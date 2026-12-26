'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { CatalogHeader } from '@/components/catalog/CatalogHeader'
import { ResultsFromControl } from '@/components/catalog/ResultsFromControl'
import { useResultsFrom } from '@/components/catalog/useResultsFrom'
import { EmptyState, LoadError, SegmentedControl } from '@/components/ui'
import {
  getPageLoadTime,
  useFirstPage,
} from '@/features/reports/browse/client/first-page/useFirstPage'
import { useUrlParams } from '@/hooks/useUrlParams'
import { useUrlSearch } from '@/hooks/useUrlSearch'
import { api } from '@/lib/api'
import { type FirstEmulatorsPage } from '@/types/first-pages'
import { formatCountLabel } from '@/utils/text'
import { setUrlParam } from '@/utils/url-params'
import { EmulatorGrid } from './components/EmulatorGrid'
import { EmulatorsSkeleton } from './components/EmulatorsSkeleton'
import { SystemRankings } from './components/SystemRankings'
import { rankPerSystem } from './emulator-ranking'
import { searchEmulators } from './search-emulators'

const VIEW_PARAM = 'view'
const VIEWS = [
  { value: 'systems', label: 'By system' },
  { value: 'az', label: 'A to Z' },
] as const

interface Props {
  firstPage: Promise<FirstEmulatorsPage | null>
}

export function EmulatorsPage(props: Props) {
  const first = useFirstPage(props.firstPage)
  const urlParams = useUrlParams()
  const [search, setSearch, searched] = useUrlSearch(urlParams, 0)
  const resultsFrom = useResultsFrom(urlParams)
  const { ownDevice } = resultsFrom
  const { keepsServerRows } = resultsFrom.myDevices
  const isDevicePending = !first.shownPage && !keepsServerRows

  const input = ownDevice ? { deviceId: ownDevice.id } : {}
  const sentData = keepsServerRows && first.answers(input) ? first.page?.data : undefined
  const listQuery = api.hardwareResults.emulators.useQuery(input, {
    enabled: !resultsFrom.isPending,
    placeholderData: keepPreviousData,
    initialData: sentData,
    initialDataUpdatedAt: getPageLoadTime,
  })
  const list = listQuery.data ?? sentData ?? first.shownPage?.data
  // The rows of the last answer say nothing about a device that was just chosen.
  const device = listQuery.isPlaceholderData ? null : resultsFrom.device
  const view = urlParams.params.get(VIEW_PARAM) === 'az' ? 'az' : 'systems'

  if (!list && !listQuery.isError) return <EmulatorsSkeleton />

  function showView(next: (typeof VIEWS)[number]['value']) {
    urlParams.changeParams((params) => {
      setUrlParam(params, VIEW_PARAM, next === 'az' ? next : null)
      params.delete('search')
    })
  }

  const systems = list?.systems.filter((system) => system.reportCount > 0) ?? []
  const found = list && searched ? searchEmulators(list, searched) : null

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      <CatalogHeader
        title="Emulators"
        detail={
          list &&
          `${formatCountLabel('emulator', list.emulators.length)} for ${formatCountLabel('system', list.systems.length)}`
        }
        searchLabel="Search emulators or systems"
        search={search}
        onSearch={setSearch}
      />
      {list ? (
        <>
          <div className="mt-4 mb-4.5 flex flex-wrap items-center gap-3 desk:mt-6 desk:mb-7">
            <SegmentedControl
              label="Order"
              options={VIEWS}
              value={view}
              onChange={showView}
              className="max-desk:flex-[1_1_18rem] desk:mr-auto"
            />
            {view === 'systems' && !searched && (
              <ResultsFromControl
                results={resultsFrom}
                isPending={isDevicePending}
                className="max-desk:flex-[1_1_18rem]"
              />
            )}
          </div>
          {found?.length === 0 ? (
            <EmptyState
              title={`No emulator found for “${searched}”`}
              detail="Search for the name of an emulator or a system."
            />
          ) : found || view === 'az' ? (
            <EmulatorGrid systems={list.systems} emulators={found ?? list.emulators} />
          ) : systems.length === 0 ? (
            <EmptyState title="No emulator has reports yet" />
          ) : (
            <SystemRankings
              rankings={rankPerSystem(list, device !== null)}
              deviceName={device?.name ?? null}
            />
          )}
        </>
      ) : (
        <LoadError
          title="The emulators could not be loaded"
          error={listQuery.error}
          onRetry={() => listQuery.refetch()}
          isRetrying={listQuery.isRefetching}
        />
      )}
    </div>
  )
}
