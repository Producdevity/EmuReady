import { type ComponentProps } from 'react'
import { WIDE_QUERY } from '@/data/breakpoints'
import BookmarkButton from '@/features/bookmarks/client/components/BookmarkButton'
import {
  getBookmarkStatus,
  useBulkBookmarkStatuses,
} from '@/features/bookmarks/client/hooks/useBulkBookmarkStatuses'
import { ReportsBrowser } from '@/features/reports/browse/client/reports/ReportsBrowser'
import { useMediaQuery } from '@/hooks/useMediaQuery'

type Props = Omit<ComponentProps<typeof ReportsBrowser>, 'renderSaveButton'>

/** The reports browser with a button on every row that saves the report. */
export function ReportList(props: Props) {
  const { browser } = props
  const isWide = useMediaQuery(WIDE_QUERY)
  const columns = isWide ? browser.shownColumns : browser.allColumns
  const canSave = columns.some((column) => column.key === 'save')
  const savableIds = canSave ? (browser.reports ?? []).map((report) => report.id) : []
  const bookmarks = useBulkBookmarkStatuses(browser.type, savableIds)

  return (
    <ReportsBrowser
      {...props}
      renderSaveButton={(report) => (
        <BookmarkButton
          reportType={browser.type}
          reportId={report.id}
          status={getBookmarkStatus(bookmarks, report.id)}
        />
      )}
    />
  )
}
