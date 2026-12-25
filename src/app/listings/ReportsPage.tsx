'use client'

import { Plus } from 'lucide-react'
import Link from 'next/link'
import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import { Button } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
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
  const kind = REPORT_KINDS[props.type]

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
      footer={
        <>
          <div className="mt-8 flex justify-center">
            <Button asChild variant="secondary" size="sm" icon={Plus}>
              <Link href={`${kind.path}/new`}>{`Add a ${kind.label}`}</Link>
            </Button>
          </div>
          <CommunitySupportBanner variant="list" />
        </>
      }
    />
  )
}
