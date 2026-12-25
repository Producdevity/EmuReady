'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { CatalogControls } from '@/components/catalog/CatalogControls'
import { CatalogGroup } from '@/components/catalog/CatalogGroup'
import { CatalogGroups } from '@/components/catalog/CatalogGroups'
import { CatalogLayout } from '@/components/catalog/CatalogLayout'
import { getFirstLetter } from '@/components/catalog/first-letter'
import { ReportCount } from '@/components/catalog/ReportCount'
import { useCatalogSections } from '@/components/catalog/useCatalogSections'
import { useCatalogUrl } from '@/components/catalog/useCatalogUrl'
import { EmulatorLogo } from '@/components/icons'
import { EmptyState, ListRow, ListSkeleton, LoadError, Pagination } from '@/components/ui'
import { WIDE_QUERY } from '@/data/breakpoints'
import { PAGINATION } from '@/data/constants'
import { useMediaQuery } from '@/hooks'
import { api } from '@/lib/api'
import { getSystemsLabel } from '@/utils/systems-label'
import { EmulatorDetail } from './components/EmulatorDetail'

const MOST_REPORTED_COUNT = 5

const ORDERS = [
  { value: 'name', label: 'A to Z' },
  { value: 'reports', label: 'Most reports' },
] as const

export function EmulatorsPage() {
  const catalog = useCatalogUrl({
    path: '/emulators',
    detailParam: 'emulatorId',
    orders: ORDERS,
  })
  const isWide = useMediaQuery(WIDE_QUERY)
  const statisticsQuery = api.listings.statistics.useQuery()
  const emulatorsQuery = api.emulators.get.useQuery(
    {
      search: catalog.searchedText || undefined,
      sortField: catalog.order === 'reports' ? 'listingCount' : 'name',
      sortDirection: catalog.order === 'reports' ? 'desc' : 'asc',
      page: catalog.page,
      limit: PAGINATION.MAX_LIMIT,
    },
    { placeholderData: keepPreviousData },
  )

  const emulators = emulatorsQuery.data?.emulators ?? []
  const pagination = emulatorsQuery.data?.pagination
  const emulatorCount = statisticsQuery.data?.emulators.toLocaleString('en')
  const hasShortcuts = catalog.order === 'name' && !catalog.search && catalog.page === 1
  const mostReportedQuery = api.emulators.trending.useQuery()
  const mostReported = mostReportedQuery.data?.slice(0, MOST_REPORTED_COUNT) ?? []

  const [firstEmulator] = hasShortcuts ? [...mostReported, ...emulators] : emulators
  const isFirstKnown = !hasShortcuts || !mostReportedQuery.isPending
  const shownId = catalog.openId ?? (isWide && isFirstKnown ? (firstEmulator?.id ?? null) : null)
  const { getRowProps } = useCatalogSections({
    sections: [
      { name: 'mostReported', entries: hasShortcuts ? mostReported : [] },
      { name: 'all', entries: emulators },
    ],
    shownId,
    getHref: catalog.getDetailHref,
  })

  function getHeading(emulator: (typeof emulators)[number]) {
    return catalog.order === 'reports' ? 'Most reports first' : getFirstLetter(emulator.name)
  }

  return (
    <CatalogLayout
      title={emulatorCount ? `${emulatorCount} emulators` : 'Emulators'}
      subtitle="The numbers count Handheld Reports."
      openId={catalog.openId}
      backHref={catalog.getDetailHref(null)}
      backLabel="All emulators"
      controls={
        <CatalogControls
          label="Search emulators"
          placeholder="Search emulators"
          catalog={catalog}
        />
      }
      list={
        emulatorsQuery.isPending ? (
          <ListSkeleton rows={10} />
        ) : emulatorsQuery.isError ? (
          <LoadError
            title="The emulators could not be loaded"
            error={emulatorsQuery.error}
            onRetry={() => emulatorsQuery.refetch()}
            isRetrying={emulatorsQuery.isRefetching}
          />
        ) : emulators.length === 0 ? (
          <EmptyState title="No emulators found" detail="Try another name." />
        ) : (
          <>
            <CatalogGroups
              items={emulators}
              getHeading={getHeading}
              before={
                hasShortcuts &&
                mostReported.length > 0 && (
                  <CatalogGroup title="Most reported">
                    {mostReported.map((emulator) => (
                      <ListRow
                        key={emulator.id}
                        {...getRowProps('mostReported', emulator.id)}
                        leading={<EmulatorLogo name={emulator.name} logo={emulator.logo} />}
                        title={emulator.name}
                        detail={getSystemsLabel(emulator.systems)}
                        trailing={<ReportCount count={emulator.listingCount} />}
                      />
                    ))}
                  </CatalogGroup>
                )
              }
            >
              {(emulator) => (
                <ListRow
                  key={emulator.id}
                  {...getRowProps('all', emulator.id)}
                  leading={<EmulatorLogo name={emulator.name} logo={emulator.logo} />}
                  title={emulator.name}
                  detail={getSystemsLabel(emulator.systems.map((system) => system.name))}
                  trailing={<ReportCount count={emulator._count.listings} />}
                />
              )}
            </CatalogGroups>
            {pagination && pagination.pages > 1 && (
              <Pagination
                page={pagination.page}
                totalPages={pagination.pages}
                totalItems={pagination.total}
                itemsPerPage={pagination.limit}
                onPageChange={(page) => {
                  catalog.setPage(page)
                  window.scrollTo({ top: 0 })
                }}
              />
            )}
          </>
        )
      }
      detail={shownId && <EmulatorDetail emulatorId={shownId} />}
    />
  )
}
