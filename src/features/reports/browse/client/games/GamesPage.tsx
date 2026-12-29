'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Pagination, SortSelect } from '@/components/ui'
import { useAddress } from '@/features/reports/browse/client/address/useAddress'
import { BrowseLayout } from '@/features/reports/browse/client/BrowseLayout'
import { useFilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { useRatingLabels } from '@/features/reports/browse/client/filters/useRatingLabels'
import { useReportFilters } from '@/features/reports/browse/client/filters/useReportFilters'
import { useFilterPanels } from '@/features/reports/browse/client/panels/useFilterPanels'
import { MoreReports } from '@/features/reports/browse/client/results/MoreReports'
import { NoResults } from '@/features/reports/browse/client/results/NoResults'
import { showResultTitle } from '@/features/reports/browse/client/results/result-title'
import { ResultsArea } from '@/features/reports/browse/client/results/ResultsArea'
import { TitleSkeleton } from '@/features/reports/browse/client/results/TitleSkeleton'
import { writeFilters } from '@/features/reports/browse/shared/address/filter-address'
import {
  type GameListAddress,
  readGameList,
  readGamesType,
  writeGameList,
} from '@/features/reports/browse/shared/address/list-address'
import { type FirstGamesPage, getGamesInput } from '@/features/reports/browse/shared/list-inputs'
import { type GameSort } from '@/features/reports/browse/shared/report-browse.schemas'
import { useExistingPage } from '@/hooks/useExistingPage'
import { getPageLoadTime, useFirstPage } from '@/hooks/useFirstPage'
import { useSearchTracking } from '@/hooks/useSearchTracking'
import { api } from '@/lib/api'
import { SENT_ALONE } from '@/lib/request-context'
import { formatCountLabel } from '@/utils/text'
import { AddGameLink } from './AddGameLink'
import { GameCard } from './GameCard'
import { GameGrid } from './GameGrid'
import { GameScopeSwitches } from './GameScopeSwitches'
import { GameSkeletons } from './GameSkeletons'

const SORT_OPTIONS: { value: GameSort; label: string }[] = [
  { value: 'reports', label: 'Most reports' },
  { value: 'rating', label: 'Best rating' },
  { value: 'title', label: 'Title' },
]

const COVERS_IN_FIRST_ROW = 6

interface Props {
  firstPage: Promise<FirstGamesPage | null>
}

export function GamesPage(props: Props) {
  const first = useFirstPage(props.firstPage)
  const panels = useFilterPanels()
  const address = useAddress(panels.overlay)
  const type = readGamesType(address.params)
  const list = readGameList(address.params)
  const controls = useReportFilters({
    address,
    type,
    searchTitles: true,
    hasServerRows: first.shownPage !== null,
    onTypeChange: (filters) =>
      address.change((params) => {
        writeFilters(params, filters)
        params.delete('page')
        if (filters.type === 'pc') params.set('type', 'pc')
        else params.delete('type')
      }),
  })
  const summary = useFilterSummary(controls)
  const ratingLabels = useRatingLabels(first.page?.scales)
  const input = getGamesInput(controls.applied, list, controls.ownHardwareIds)
  const sentData = controls.keepsServerRows && first.answers(input) ? first.page?.data : undefined
  const gamesQuery = api.reportBrowse.games.useQuery(input, {
    enabled: controls.isReady,
    placeholderData: keepPreviousData,
    initialData: sentData,
    initialDataUpdatedAt: getPageLoadTime,
    trpc: SENT_ALONE,
  })
  const trackSearch = useSearchTracking('games')
  const { search } = controls.written
  useEffect(() => trackSearch(search), [search, trackSearch])

  const data = gamesQuery.data ?? sentData ?? first.shownPage?.data
  const games = data?.games
  const { applied } = controls
  const onlyDeviceId =
    applied.type === 'handheld' && applied.deviceIds.length === 1 ? applied.deviceIds[0] : undefined
  const pagination = data?.pagination

  function changeList(change: Partial<GameListAddress>, options?: { replace: boolean }) {
    address.change((params) => writeGameList(params, { ...list, page: 1, ...change }), options)
  }

  useExistingPage({
    page: pagination?.page ?? 1,
    pageCount: gamesQuery.isPlaceholderData ? undefined : pagination?.pages,
    onPageChange: (page) => changeList({ page }, { replace: true }),
  })

  function clear() {
    controls.clear((params) => writeGameList(params, { ...list, page: 1, scope: 'withReports' }))
  }

  return (
    <BrowseLayout
      controls={controls}
      summary={summary}
      panels={panels}
      searchLabel="Search in these games"
      title={getTitle()}
      showLabel={pagination ? `Show ${formatCountLabel('game', pagination.total)}` : 'Show games'}
      onClear={clear}
      filterSwitches={
        <GameScopeSwitches
          filters={controls.filters}
          scope={list.scope}
          onChange={(scope) => changeList({ scope })}
        />
      }
      wideControls={
        <SortSelect
          hasPrefix
          options={SORT_OPTIONS}
          value={list.sort}
          onChange={(sort) => changeList({ sort })}
        />
      }
      phoneControls={
        <SortSelect
          options={SORT_OPTIONS}
          value={list.sort}
          onChange={(sort) => changeList({ sort })}
        />
      }
    >
      <ResultsArea
        query={gamesQuery}
        subject="Games"
        hasData={games !== undefined}
        skeleton={<GameSkeletons />}
      >
        {games?.length === 0 ? (
          <NoResults controls={controls} onClear={clear} />
        ) : (
          <GameGrid gameIds={(games ?? []).map((game) => game.id)}>
            {games?.map((game, index) => (
              <li key={game.id} data-item={game.id} className="rounded-cover">
                <GameCard
                  game={game}
                  ratingLabels={ratingLabels}
                  type={type}
                  deviceId={onlyDeviceId}
                  preload={index < COVERS_IN_FIRST_ROW}
                />
              </li>
            ))}
          </GameGrid>
        )}
        {pagination && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.pages}
            totalItems={pagination.total}
            itemsPerPage={pagination.limit}
            onPageChange={(page) => {
              changeList({ page })
              showResultTitle()
            }}
          />
        )}
        {pagination && (
          <MoreReports controls={controls} summary={summary} total={pagination.total} />
        )}
        <AddGameLink />
      </ResultsArea>
    </BrowseLayout>
  )

  function getTitle() {
    if (pagination) return formatCountLabel('game', pagination.total)
    return gamesQuery.isError ? 'Games' : <TitleSkeleton noun="games" />
  }
}
