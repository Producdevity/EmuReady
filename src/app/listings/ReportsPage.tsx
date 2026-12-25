'use client'

import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import { WIDE_QUERY } from '@/data/breakpoints'
import BookmarkButton from '@/features/bookmarks/client/components/BookmarkButton'
import {
  getBookmarkStatus,
  useBulkBookmarkStatuses,
} from '@/features/bookmarks/client/hooks/useBulkBookmarkStatuses'
import { ReportsBrowser } from '@/features/reports/browse/client/reports/ReportsBrowser'
import { useReportsBrowser } from '@/features/reports/browse/client/reports/useReportsBrowser'
import { type FirstReportsPage } from '@/features/reports/browse/shared/list-inputs'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { type ListingType } from '@/schemas/common'

interface Props {
  type: ListingType
  firstPage: Promise<FirstReportsPage | null>
}

export function ReportsPage(props: Props) {
  const browser = useReportsBrowser(props.type, props.firstPage)
  const isWide = useMediaQuery(WIDE_QUERY)
  const columns = isWide ? browser.shownColumns : browser.allColumns
  const canSave = columns.some((column) => column.key === 'save')
  const savableIds = canSave ? (browser.reports ?? []).map((report) => report.id) : []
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
