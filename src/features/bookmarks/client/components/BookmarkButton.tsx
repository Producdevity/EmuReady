'use client'

import { Bookmark } from 'lucide-react'
import { Button, Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui'
import {
  useBookmarkToggle,
  type BookmarkedReport,
} from '@/features/bookmarks/client/hooks/useBookmarkToggle'
import { type BookmarkStatus } from '@/features/bookmarks/client/hooks/useBulkBookmarkStatuses'

interface Props extends BookmarkedReport {
  status?: BookmarkStatus
}

function BookmarkButton(props: Props) {
  const { user, isBookmarked, isPending, isStatusPending, isStatusError, handleToggle } =
    useBookmarkToggle(props, props.status)

  if (!user) return null

  const disabled = isPending || isStatusPending || isStatusError
  const label = isStatusError
    ? 'Saved reports could not be loaded'
    : isBookmarked
      ? 'Remove from saved'
      : 'Save report'

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="secondary"
          size="icon"
          className="size-10 rounded-lg aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          onClick={(event) => {
            event.stopPropagation()
            if (!disabled) handleToggle()
          }}
          onAuxClick={(event) => event.stopPropagation()}
          aria-disabled={disabled}
          aria-pressed={isStatusPending || isStatusError ? undefined : isBookmarked}
          aria-label={label}
        >
          <Bookmark aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  )
}

export default BookmarkButton
