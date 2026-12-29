import { Search, SlidersHorizontal } from 'lucide-react'
import { type ReactNode, useId, useRef, useState } from 'react'
import { type UserProfile, type UserReport } from '@/app/users/[id]/user-profile'
import { type ReportTab, type useUserPageState } from '@/app/users/[id]/useUserPageState'
import { Button, Card, EmptyState, Input, Pagination } from '@/components/ui'
import { useExistingPage } from '@/hooks/useExistingPage'
import { DeviceFilter } from './DeviceFilter'
import { MonthList } from './MonthList'
import { ReportRow } from './ReportRow'
import { UserReportFilters } from './UserReportFilters'
import { VoteRow } from './VoteRow'

const EMPTY_TEXT: Record<ReportTab, string> = {
  listings: 'No Handheld Reports',
  pcListings: 'No PC Reports',
  votes: 'No votes',
}

interface Props {
  user: Pick<
    UserProfile,
    'listings' | 'pcListings' | 'votes' | '_count' | 'filterOptions' | 'ratings'
  >
  tab: ReportTab
  state: ReturnType<typeof useUserPageState>
  tabBar: ReactNode
}

export function UserReports(props: Props) {
  const { user, tab, state } = props
  const topRef = useRef<HTMLDivElement>(null)
  const filtersId = useId()
  const { rating, system, emulator, device } = state.filters
  const [isFilterOpen, setIsFilterOpen] = useState(
    Boolean(rating || system || emulator || state.filters.pcEmulator),
  )
  const { pagination } = user[tab]
  const { devices } = user.filterOptions
  const total = user._count[tab]
  const isHandheld = tab === 'listings'
  const isSearch = state.search !== ''
  const isNarrowed =
    isSearch ||
    (isHandheld
      ? Boolean(rating || system || emulator || device)
      : tab === 'pcListings' && Boolean(state.filters.pcEmulator))
  const searchLabel = `Search ${tab === 'votes' ? 'votes' : 'reports'}`

  useExistingPage({
    page: pagination.page,
    pageCount: pagination.pages,
    onPageChange: (page) => state.setPage(tab, page),
  })

  function changePage(page: number) {
    state.setPage(tab, page)
    topRef.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <div ref={topRef} className="scroll-mt-(--header-height)">
      <div className="flex flex-wrap items-center gap-3">
        {props.tabBar}
        {total > 0 && (
          <Input
            type="search"
            aria-label={searchLabel}
            placeholder={searchLabel}
            leftIcon={<Search aria-hidden className="size-4.5" />}
            value={state.searchText}
            onChange={(event) => state.setSearchText(event.target.value)}
            className="min-w-52 flex-1"
          />
        )}
        {tab !== 'votes' && total > 0 && (
          <Button
            variant="secondary"
            size="icon"
            icon={SlidersHorizontal}
            aria-label="Filters"
            title="Filters"
            aria-expanded={isFilterOpen}
            aria-controls={filtersId}
            onClick={() => setIsFilterOpen(!isFilterOpen)}
          />
        )}
      </div>
      {tab !== 'votes' && isFilterOpen && (
        <UserReportFilters isHandheld={isHandheld} id={filtersId} user={user} state={state} />
      )}
      {isHandheld && devices.length > 1 && (
        <DeviceFilter
          devices={devices}
          deviceId={device}
          onChange={(deviceId) => state.setFilter('device', deviceId)}
        />
      )}

      <Card className="mt-3 p-0 desk:p-0">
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
          <MonthList items={user.votes.items} isGrouped={!isSearch}>
            {(vote) => <VoteRow key={vote.id} vote={vote} />}
          </MonthList>
        ) : (
          <MonthList<UserReport> items={user[tab].items} isGrouped={!isSearch}>
            {(report) => (
              <ReportRow
                key={report.id}
                report={report}
                isHardwareShown={!(isHandheld && device)}
              />
            )}
          </MonthList>
        )}
      </Card>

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
