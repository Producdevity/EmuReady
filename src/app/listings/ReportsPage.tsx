'use client'

import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import BookmarkButton from '@/features/bookmarks/client/components/BookmarkButton'
import {
  getBookmarkStatus,
  useBulkBookmarkStatuses,
} from '@/features/bookmarks/client/hooks/useBulkBookmarkStatuses'
import { ReportsBrowser } from '@/features/reports/browse/client/reports/ReportsBrowser'
import { useReportsBrowser } from '@/features/reports/browse/client/reports/useReportsBrowser'
import { type ListingType } from '@/schemas/common'

interface Props {
  type: ListingType
}

export function ReportsPage(props: Props) {
  const browser = useReportsBrowser(props.type)
  const hasSaveColumn = browser.shownColumns.some((column) => column.key === 'save')
  const savableIds = hasSaveColumn ? (browser.reports ?? []).map((report) => report.id) : []
  const bookmarks = useBulkBookmarkStatuses(props.type, savableIds)

  return (
    <ReportsBrowser
      browser={browser}
      renderSaveButton={(report) => (
        <BookmarkButton
          reportType={props.type}
          reportId={report.id}
          status={getBookmarkStatus(bookmarks, report.id)}
        />
      )}
      footer={<CommunitySupportBanner variant="list" />}
    />
  )
}
