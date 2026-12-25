'use client'

import { Bookmark, BookmarkCheck } from 'lucide-react'
import { Button, StableLabel } from '@/components/ui'
import {
  type BookmarkedReport,
  useBookmarkToggle,
} from '@/features/bookmarks/client/hooks/useBookmarkToggle'

type Props = BookmarkedReport

export function SaveReportButton(props: Props) {
  const bookmark = useBookmarkToggle(props)

  if (!bookmark.user) return null

  return (
    <Button
      variant="secondary"
      size="sm"
      icon={bookmark.isBookmarked ? BookmarkCheck : Bookmark}
      aria-pressed={bookmark.isBookmarked}
      aria-disabled={bookmark.isStatusPending}
      disabled={bookmark.isStatusError}
      onClick={bookmark.handleToggle}
    >
      <StableLabel label={bookmark.isBookmarked ? 'Saved' : 'Save'} labels={['Save', 'Saved']} />
    </Button>
  )
}
