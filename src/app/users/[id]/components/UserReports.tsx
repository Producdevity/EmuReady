import { Search } from 'lucide-react'
import { useRef } from 'react'
import { type UserProfile, type UserReport } from '@/app/users/[id]/user-profile'
import { type ReportTab, type useUserPageState } from '@/app/users/[id]/useUserPageState'
import { Button, EmptyState, GroupedList, Input, Pagination } from '@/components/ui'
import { useLocalizedDate } from '@/utils/date'
import { ReportRow } from './ReportRow'
import { UserReportFilters } from './UserReportFilters'
import { VoteRow } from './VoteRow'

const EMPTY_TEXT: Record<ReportTab, string> = {
  listings: 'No Handheld Reports yet',
  pcListings: 'No PC Reports yet',
  votes: 'No votes yet',
}

interface Props {
  user: UserProfile
  tab: ReportTab
  state: ReturnType<typeof useUserPageState>
}

export function UserReports(props: Props) {
  const { user, tab, state } = props
  const { formatMonthYear } = useLocalizedDate()
  const topRef = useRef<HTMLDivElement>(null)
  const { pagination } = user[tab]
  const isHandheld = tab === 'listings'
  const isNarrowed =
    Boolean(state.search) || (isHandheld && Object.values(state.filters).some(Boolean))

  function getHeading(item: { createdAt: Date }) {
    return formatMonthYear(item.createdAt)
  }

  function changePage(page: number) {
    state.setPage(tab, page)
    topRef.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <div ref={topRef} className="scroll-mt-(--header-height)">
      <Input
        type="search"
        aria-label="Search reports"
        placeholder="Search reports"
        leftIcon={<Search aria-hidden className="size-4.5" />}
        value={state.searchText}
        onChange={(event) => state.setSearchText(event.target.value)}
        className="mb-3"
      />
      {isHandheld && user._count.listings > 0 && <UserReportFilters user={user} state={state} />}

      <div className="mt-7">
        {pagination.total === 0 ? (
          isNarrowed ? (
            <EmptyState title="No reports found" detail="Try another search or filter.">
              <Button variant="secondary" onClick={state.clearResults}>
                Clear search and filters
              </Button>
            </EmptyState>
          ) : (
            <EmptyState title={EMPTY_TEXT[tab]} />
          )
        ) : tab === 'votes' ? (
          <GroupedList surface="flat" items={user.votes.items} getHeading={getHeading}>
            {(vote) => <VoteRow key={vote.id} vote={vote} />}
          </GroupedList>
        ) : (
          <GroupedList<UserReport> surface="flat" items={user[tab].items} getHeading={getHeading}>
            {(report) => <ReportRow key={report.id} report={report} />}
          </GroupedList>
        )}
      </div>

      <Pagination
        page={pagination.page}
        totalPages={pagination.pages}
        totalItems={pagination.total}
        itemsPerPage={pagination.limit}
        onPageChange={changePage}
      />
    </div>
  )
}
