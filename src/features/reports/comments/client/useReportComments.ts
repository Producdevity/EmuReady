import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { type z } from 'zod'
import { type CommentWithReplies, type PinnedCommentData } from '@/components/comments'
import { type CommentSortSchema } from '@/features/reports/comments/shared/report-comment.schemas'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'

export type CommentSort = z.output<typeof CommentSortSchema>

export const COMMENT_PAGE_SIZE = 20

interface CommentThreadPage {
  comments: CommentWithReplies[]
  pinnedComment: PinnedCommentData | null
  total: number
  hasMore: boolean
}

export interface NewReportComment {
  content: string
  parentId?: string
  humanVerificationToken?: string
}

export interface ReportComments {
  thread: CommentThreadPage | undefined
  isLoading: boolean
  isLoadingMore: boolean
  sortBy: CommentSort
  setSortBy: (sortBy: CommentSort) => void
  loadMore: () => void
  refresh: () => void
  create: (comment: NewReportComment) => Promise<unknown>
  edit: (edit: { commentId: string; content: string }) => Promise<unknown>
  remove: (commentId: string) => Promise<unknown>
  vote: (commentId: string, value: boolean) => Promise<unknown>
  pin: (pin: { commentId: string; replaceExisting: boolean }) => Promise<unknown>
  unpin: () => Promise<unknown>
  isCreating: boolean
  isEditing: boolean
}

function useCommentPages() {
  const [sortBy, setSort] = useState<CommentSort>('newest')
  const [pages, setPages] = useState(1)
  return {
    sortBy,
    page: { sortBy, limit: pages * COMMENT_PAGE_SIZE, offset: 0 },
    setSortBy: (next: CommentSort) => {
      setSort(next)
      setPages(1)
    },
    loadMore: () => setPages((current) => current + 1),
  }
}

function logRefreshError(error: unknown) {
  logger.error('[ReportComments] refresh failed:', error)
}

export function useHandheldReportComments(reportId: string): ReportComments {
  const utils = api.useUtils()
  const pages = useCommentPages()
  const threadQuery = api.listings.getSortedComments.useQuery(
    { listingId: reportId, ...pages.page },
    { placeholderData: keepPreviousData },
  )
  const refresh = () => {
    utils.listings.getSortedComments.invalidate({ listingId: reportId }).catch(logRefreshError)
  }
  const onSuccess = { onSuccess: refresh }
  const createComment = api.listings.createComment.useMutation(onSuccess)
  const editComment = api.listings.editComment.useMutation(onSuccess)
  const deleteComment = api.listings.deleteComment.useMutation(onSuccess)
  const voteComment = api.listings.voteComment.useMutation(onSuccess)
  const pinComment = api.listings.pinComment.useMutation(onSuccess)
  const unpinComment = api.listings.unpinComment.useMutation(onSuccess)

  return {
    thread: threadQuery.data,
    isLoading: threadQuery.isPending,
    isLoadingMore: threadQuery.isFetching && threadQuery.isPlaceholderData,
    sortBy: pages.sortBy,
    setSortBy: pages.setSortBy,
    loadMore: pages.loadMore,
    refresh,
    create: (comment) => createComment.mutateAsync({ listingId: reportId, ...comment }),
    edit: (edit) => editComment.mutateAsync(edit),
    remove: (commentId) => deleteComment.mutateAsync({ commentId }),
    vote: (commentId, value) => voteComment.mutateAsync({ commentId, value }),
    pin: (pin) => pinComment.mutateAsync({ listingId: reportId, ...pin }),
    unpin: () => unpinComment.mutateAsync({ listingId: reportId }),
    isCreating: createComment.isPending,
    isEditing: editComment.isPending,
  }
}

export function usePcReportComments(reportId: string): ReportComments {
  const utils = api.useUtils()
  const pages = useCommentPages()
  const threadQuery = api.pcListings.getComments.useQuery(
    { pcListingId: reportId, ...pages.page },
    { placeholderData: keepPreviousData },
  )
  const refresh = () => {
    utils.pcListings.getComments.invalidate({ pcListingId: reportId }).catch(logRefreshError)
  }
  const onSuccess = { onSuccess: refresh }
  const createComment = api.pcListings.createComment.useMutation(onSuccess)
  const editComment = api.pcListings.updateComment.useMutation(onSuccess)
  const deleteComment = api.pcListings.deleteComment.useMutation(onSuccess)
  const voteComment = api.pcListings.voteComment.useMutation(onSuccess)
  const pinComment = api.pcListings.pinComment.useMutation(onSuccess)
  const unpinComment = api.pcListings.unpinComment.useMutation(onSuccess)

  return {
    thread: threadQuery.data,
    isLoading: threadQuery.isPending,
    isLoadingMore: threadQuery.isFetching && threadQuery.isPlaceholderData,
    sortBy: pages.sortBy,
    setSortBy: pages.setSortBy,
    loadMore: pages.loadMore,
    refresh,
    create: (comment) => createComment.mutateAsync({ pcListingId: reportId, ...comment }),
    edit: (edit) => editComment.mutateAsync(edit),
    remove: (commentId) => deleteComment.mutateAsync({ commentId }),
    vote: (commentId, value) => voteComment.mutateAsync({ commentId, value }),
    pin: (pin) => pinComment.mutateAsync({ pcListingId: reportId, ...pin }),
    unpin: () => unpinComment.mutateAsync({ pcListingId: reportId }),
    isCreating: createComment.isPending,
    isEditing: editComment.isPending,
  }
}
