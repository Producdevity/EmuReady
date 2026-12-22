import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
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

export function useReportComments(reportType: ListingType, reportId: string) {
  const utils = api.useUtils()
  const router = reportType === 'handheld' ? api.listings : api.pcListings
  const threadCache =
    reportType === 'handheld' ? utils.listings.getComments : utils.pcListings.getComments
  const [sortBy, setSort] = useState<CommentSort>('newest')
  const [pages, setPages] = useState(1)

  const threadQuery = router.getComments.useQuery(
    { reportId, sortBy, limit: pages * COMMENT_PAGE_SIZE, offset: 0 },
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

  return {
    thread: threadQuery.data,
    isLoading: threadQuery.isPending,
    isLoadingMore: threadQuery.isFetching && threadQuery.isPlaceholderData,
    sortBy,
    setSortBy: (next: CommentSort) => {
      setSort(next)
      setPages(1)
    },
    loadMore: () => setPages((current) => current + 1),
    refresh,
    create: (comment: NewReportComment) => createComment.mutateAsync({ reportId, ...comment }),
    edit: (edit: { commentId: string; content: string }) => editComment.mutateAsync(edit),
    remove: (commentId: string) => deleteComment.mutateAsync({ commentId }),
    vote: (commentId: string, value: boolean) => voteComment.mutateAsync({ commentId, value }),
    pin: (pin: { commentId: string; replaceExisting: boolean }) =>
      pinComment.mutateAsync({ reportId, ...pin }),
    unpin: () => unpinComment.mutateAsync({ reportId }),
    isCreating: createComment.isPending,
    isEditing: editComment.isPending,
  }
}
