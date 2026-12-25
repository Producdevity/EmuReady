import { useState } from 'react'
import * as z from 'zod'
import { FlagRow } from '@/app/admin/components/FlagRow'
import { AdminListView, AdminToolbar } from '@/components/admin'
import { FilterSelect, List } from '@/components/ui'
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
              <FlagRow key={`${flag.listingType}-${flag.id}`} flag={flag} />
            ))}
          </List>
        )}
      </AdminListView>
    </>
  )
}
