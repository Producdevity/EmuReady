import { useState } from 'react'
import * as z from 'zod'
import { AdminListView, AdminToolbar, StatusBadge } from '@/components/admin'
import { Cover, FilterSelect, List, ListRow, LocalizedDate } from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { FLAG_REASON_NAMES } from '@/features/reports/flag/shared/flag-reasons'
import { api } from '@/lib/api'
import { ReportStatus } from '@orm'

const PAGE_SIZE = 12

const StatusFilter = z.enum(ReportStatus).optional().catch(undefined)
const STATUS_OPTIONS = [
  { value: '', label: 'All' },
  { value: ReportStatus.PENDING, label: 'Pending' },
  { value: ReportStatus.UNDER_REVIEW, label: 'In review' },
  { value: ReportStatus.RESOLVED, label: 'Resolved' },
  { value: ReportStatus.DISMISSED, label: 'Dismissed' },
]

interface Props {
  userId: string
}

/** What others flagged on the reports of this user. */
export function UserFlagsTab(props: Props) {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const query = api.listingReports.getUserReports.useQuery(
    { userId: props.userId, page, limit: PAGE_SIZE, status: StatusFilter.parse(status) },
    { placeholderData: (previous) => previous },
  )

  return (
    <>
      <AdminToolbar>
        <FilterSelect
          label="Status"
          options={STATUS_OPTIONS}
          value={status}
          onChange={(value) => {
            setStatus(value)
            setPage(1)
          }}
        />
      </AdminToolbar>
      <AdminListView
        rows={query.data?.reports}
        query={query}
        pagination={query.data?.pagination}
        onPageChange={setPage}
        empty={
          status
            ? { title: 'No flags found', detail: 'Try another status.' }
            : { title: 'No flags', detail: 'Nobody flagged a report of this user.' }
        }
      >
        {(flags) => (
          <List surface="flat">
            {flags.map((flag) => (
              <ListRow
                key={`${flag.listingType}-${flag.id}`}
                href={reportHref(flag.listingType, flag.listingId)}
                title={flag.gameTitle}
                leading={<Cover title={flag.gameTitle} src={null} size="sm" />}
                detail={
                  <>
                    <span className="block">
                      {`${REPORT_KINDS[flag.listingType].label}, ${FLAG_REASON_NAMES[flag.reason]}, flagged by ${flag.reportedBy.name ?? 'a user without a name'}, `}
                      <LocalizedDate date={flag.createdAt} format="date" />
                    </span>
                    {flag.description && <span className="block">{flag.description}</span>}
                    {flag.reviewedBy && (
                      <span className="block">
                        {[
                          `Reviewed by ${flag.reviewedBy.name ?? 'a user without a name'}`,
                          flag.reviewNotes,
                        ]
                          .filter(Boolean)
                          .join(': ')}
                      </span>
                    )}
                  </>
                }
                trailing={<StatusBadge status={flag.status} />}
              />
            ))}
          </List>
        )}
      </AdminListView>
    </>
  )
}
