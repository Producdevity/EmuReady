import { keepPreviousData } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useState } from 'react'
import { type z } from 'zod'
import { type CommentSortSchema } from '@/features/reports/comments/shared/report-comment.schemas'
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

const FIRST_COMMENTS = { sortBy: 'newest', limit: COMMENT_PAGE_SIZE, offset: 0 } as const

/** Asks for the first comments together with the report, instead of after it. */
export function usePrefetchReportComments(reportType: ListingType, reportId: string) {
  const utils = api.useUtils()
  const thread =
    reportType === 'handheld' ? utils.listings.getComments : utils.pcListings.getComments
  const prefetch = useEffectEvent(() => void thread.prefetch({ reportId, ...FIRST_COMMENTS }))
  useEffect(() => prefetch(), [reportId])
}

export function useReportComments(reportType: ListingType, reportId: string) {
  const utils = api.useUtils()
  const router = reportType === 'handheld' ? api.listings : api.pcListings
  const threadCache =
    reportType === 'handheld' ? utils.listings.getComments : utils.pcListings.getComments
  const [sortBy, setSort] = useState<CommentSort>(FIRST_COMMENTS.sortBy)
  const [pages, setPages] = useState(1)
  const [postedCommentId, setPostedCommentId] = useState<string>()

  const threadQuery = router.getComments.useQuery(
    { reportId, ...FIRST_COMMENTS, sortBy, limit: pages * COMMENT_PAGE_SIZE },
    { placeholderData: keepPreviousData },
  )
  const refresh = () => {
    threadCache.invalidate({ reportId }).catch((error: unknown) => {
      logger.error('[ReportComments] refresh failed:', error)
    })
  }
  const onSuccess = { onSuccess: refresh }
  const createComment = router.createComment.useMutation(onSuccess)
  const editComment = router.updateComment.useMutation(onSuccess)
  const deleteComment = router.deleteComment.useMutation(onSuccess)
  const voteComment = router.voteComment.useMutation(onSuccess)
  const pinComment = router.pinComment.useMutation(onSuccess)
  const unpinComment = router.unpinComment.useMutation(onSuccess)

  function changeSort(next: CommentSort) {
    setSort(next)
    setPages(1)
  }

  async function create(comment: NewReportComment) {
    const posted = await createComment.mutateAsync({ reportId, ...comment })
    setPostedCommentId(posted.id)
    if (!comment.parentId) changeSort('newest')
  }

  return {
    thread: threadQuery.data,
    isLoading: threadQuery.isPending,
    error: threadQuery.error,
    isRetrying: threadQuery.isRefetching,
    retry: () => void threadQuery.refetch(),
    isLoadingMore: threadQuery.isFetching && threadQuery.isPlaceholderData,
    sortBy,
    setSortBy: changeSort,
    loadMore: () => setPages((current) => current + 1),
    refresh,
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
