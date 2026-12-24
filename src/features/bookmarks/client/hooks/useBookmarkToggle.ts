import { useUser } from '@clerk/nextjs'
import { skipToken } from '@tanstack/react-query'
import { useState } from 'react'
import { STALE_TIMES } from '@/data/constants'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'
import getErrorMessage from '@/utils/getErrorMessage'
import { type BookmarkStatus } from './useBulkBookmarkStatuses'

export interface BookmarkedReport {
  reportType: ListingType
  reportId: string
}

export function useBookmarkToggle(report: BookmarkedReport, status?: BookmarkStatus) {
  const { user } = useUser()
  const utils = api.useUtils()
  const [optimisticBookmarked, setOptimisticBookmarked] = useState<boolean | null>(null)

  const { reportType, reportId } = report
  const identity = `${reportType}:${reportId}`
  const [previousIdentity, setPreviousIdentity] = useState(identity)
  if (previousIdentity !== identity) {
    setPreviousIdentity(identity)
    setOptimisticBookmarked(null)
  }

  const statusQuery = api.bookmarks.isBookmarked.useQuery(
    user && !status ? { reportType, reportId } : skipToken,
    { staleTime: STALE_TIMES.USER_ACTION },
  )

  const resetOptimistic = () => setOptimisticBookmarked(null)
  const mutationOptions = {
    onSuccess: async () => {
      await Promise.all([
        utils.bookmarks.isBookmarked.invalidate({ reportType, reportId }),
        utils.bookmarks.getBulkStatuses.invalidate({ reportType }),
      ])
      resetOptimistic()
      const list =
        reportType === 'handheld'
          ? utils.bookmarks.getListingBookmarks
          : utils.bookmarks.getPcListingBookmarks
      await Promise.all([list.invalidate(), utils.bookmarks.getCounts.invalidate()])
    },
    onError: (error: unknown) => {
      resetOptimistic()
      toast.error(getErrorMessage(error))
    },
  }
  const bookmarkMutation = api.bookmarks.bookmark.useMutation(mutationOptions)
  const unbookmarkMutation = api.bookmarks.unbookmark.useMutation(mutationOptions)

  const isBookmarked =
    optimisticBookmarked ?? status?.isBookmarked ?? statusQuery.data?.isBookmarked ?? false
  const isPending = bookmarkMutation.isPending || unbookmarkMutation.isPending

  const isStatusPending = status?.isPending ?? (statusQuery.isPending || statusQuery.isFetching)
  const isStatusError = status?.isError ?? statusQuery.isError

  const handleToggle = () => {
    if (!user || isPending || isStatusPending || isStatusError) return

    setOptimisticBookmarked(!isBookmarked)

    const mutation = isBookmarked ? unbookmarkMutation : bookmarkMutation
    mutation.mutate({ reportType, reportId })
  }

  return {
    user,
    isBookmarked,
    isPending,
    isStatusPending,
    isStatusError,
    handleToggle,
  }
}
