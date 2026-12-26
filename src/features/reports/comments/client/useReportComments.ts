import {
  infiniteQueryOptions,
  keepPreviousData,
  noop,
  useInfiniteQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { getQueryKey } from '@trpc/react-query'
import { useEffect, useEffectEvent, useState } from 'react'
import { uniqueBy } from 'remeda'
import { type z } from 'zod'
import { type CommentSortSchema } from '@/features/reports/comments/shared/report-comment.schemas'
import { afterQueriesRender } from '@/lib/after-queries-render'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import { type ListingType } from '@/schemas/common'

export type CommentSort = z.output<typeof CommentSortSchema>

const COMMENT_PAGE_SIZE = 20

export interface NewReportComment {
  content: string
  parentId?: string
  humanVerificationToken?: string
}

const FIRST_SORT: CommentSort = 'newest'

/** The offset pages of a thread, under the key that `getComments.invalidate` clears. */
function useThreadPages(reportType: ListingType, reportId: string, sortBy: CommentSort) {
  const { client } = api.useUtils()
  const [router, threadClient] =
    reportType === 'handheld'
      ? [api.listings, client.listings]
      : [api.pcListings, client.pcListings]

  return infiniteQueryOptions({
    queryKey: getQueryKey(router.getComments, { reportId, sortBy }, 'infinite'),
    queryFn: ({ pageParam, signal }) =>
      threadClient.getComments.query(
        { reportId, sortBy, limit: COMMENT_PAGE_SIZE, offset: pageParam },
        { signal },
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) =>
      lastPage.hasMore ? pages.length * COMMENT_PAGE_SIZE : undefined,
  })
}

/** Asks for the first comments together with the report, instead of after it. */
export function usePrefetchReportComments(reportType: ListingType, reportId: string) {
  const queryClient = useQueryClient()
  const threadPages = useThreadPages(reportType, reportId, FIRST_SORT)
  const prefetch = useEffectEvent(() => void queryClient.infiniteQuery(threadPages).catch(noop))
  useEffect(() => prefetch(), [reportId])
}

export function useReportComments(reportType: ListingType, reportId: string) {
  const utils = api.useUtils()
  const router = reportType === 'handheld' ? api.listings : api.pcListings
  const threadCache =
    reportType === 'handheld' ? utils.listings.getComments : utils.pcListings.getComments
  const [sortBy, setSortBy] = useState(FIRST_SORT)
  const [postedCommentId, setPostedCommentId] = useState<string>()

  const threadQuery = useInfiniteQuery({
    ...useThreadPages(reportType, reportId, sortBy),
    placeholderData: keepPreviousData,
  })
  const pages = threadQuery.data?.pages ?? []
  const refresh = () =>
    threadCache.invalidate({ reportId }).catch((error: unknown) => {
      logger.error('[ReportComments] refresh failed:', error)
    })
  const onSuccess = { onSuccess: () => void refresh() }
  const createComment = router.createComment.useMutation(onSuccess)
  const editComment = router.updateComment.useMutation(onSuccess)
  const deleteComment = router.deleteComment.useMutation(onSuccess)
  const voteComment = router.voteComment.useMutation({
    onSuccess: () => refresh().then(afterQueriesRender),
  })
  const pinComment = router.pinComment.useMutation(onSuccess)
  const unpinComment = router.unpinComment.useMutation(onSuccess)

  async function create(comment: NewReportComment) {
    const posted = await createComment.mutateAsync({ reportId, ...comment })
    setPostedCommentId(posted.id)
    if (!comment.parentId) setSortBy('newest')
  }

  return {
    // A comment moves to the next page when a new one is posted between two requests.
    comments: uniqueBy(
      pages.flatMap((page) => page.comments),
      (comment) => comment.id,
    ),
    pinnedComment: pages[0]?.pinnedComment ?? null,
    total: pages.at(-1)?.total ?? 0,
    hasMore: threadQuery.hasNextPage,
    isLoading: threadQuery.isPending,
    loadError: threadQuery.data ? null : threadQuery.error,
    hasMoreFailed: threadQuery.isFetchNextPageError,
    isRetrying: threadQuery.isRefetching,
    retry: () => void threadQuery.refetch(),
    isLoadingMore: threadQuery.hasNextPage && threadQuery.isFetching,
    sortBy,
    setSortBy,
    loadMore: () => void threadQuery.fetchNextPage(),
    refresh: () => void refresh(),
    create,
    postedCommentId,
    edit: (edit: { commentId: string; content: string }) => editComment.mutateAsync(edit),
    remove: (commentId: string) => deleteComment.mutateAsync({ commentId }),
    vote: (commentId: string, value: boolean) => voteComment.mutateAsync({ commentId, value }),
    pin: (pin: { commentId: string; replaceExisting: boolean }) =>
      pinComment.mutateAsync({ reportId, ...pin }),
    unpin: () => unpinComment.mutateAsync({ reportId }),
    isSaving: createComment.isPending || editComment.isPending,
  }
}
