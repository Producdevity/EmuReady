'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { CatalogControls } from '@/components/catalog/CatalogControls'
import { CatalogGroup } from '@/components/catalog/CatalogGroup'
import { CatalogGroups } from '@/components/catalog/CatalogGroups'
import { CatalogLayout } from '@/components/catalog/CatalogLayout'
import { getFirstLetter } from '@/components/catalog/first-letter'
import { ReportCount } from '@/components/catalog/ReportCount'
import { useCatalogSections } from '@/components/catalog/useCatalogSections'
import { useCatalogUrl } from '@/components/catalog/useCatalogUrl'
import {
  Autocomplete,
  EmptyState,
  ListRow,
  ListSkeleton,
  LoadError,
  Pagination,
} from '@/components/ui'
import { WIDE_QUERY } from '@/data/breakpoints'
import { LOOKUP_PAGINATION } from '@/data/constants'
import { toSocOption, useSocOptions } from '@/features/hardware/soc/client/hooks/useSocOptions'
import { useMediaQuery } from '@/hooks'
import { useMyDevices } from '@/hooks/useMyDevices'
import { api } from '@/lib/api'
import { brandedName } from '@/utils/hardware-label'
import { formatCountLabel } from '@/utils/text'
import { type BrandLetter, getBrandLetters } from './brand-letters'
import { BrandLetters } from './components/BrandLetters'
import { DeviceDetail } from './components/DeviceDetail'
import { DEVICE_ORDERS, DEVICE_SORTS } from './device-orders'

const PAGE_SIZE = 60
const MOST_REPORTED_COUNT = 5

function showLetter(letter: string) {
  document.querySelector(`[data-letter="${CSS.escape(letter)}"]`)?.scrollIntoView()
}

export function DevicesPage() {
  const catalog = useCatalogUrl({
    path: '/devices',
    detailParam: 'deviceId',
    orders: DEVICE_ORDERS,
  })
  const isWide = useMediaQuery(WIDE_QUERY)
  const letterToShow = useRef<string | null>(null)
  const socOptions = useSocOptions()

  const socId = catalog.getFilter('socId')
  const socQuery = api.socs.byId.useQuery({ id: socId ?? '' }, { enabled: Boolean(socId) })
  const brandsQuery = api.deviceBrands.get.useQuery({ limit: LOOKUP_PAGINATION.MAX_LIMIT })
  const devicesQuery = api.devices.get.useQuery(
    {
      search: catalog.searchedText || undefined,
      socId,
      ...DEVICE_SORTS[catalog.order],
      page: catalog.page,
      limit: PAGE_SIZE,
    },
    { placeholderData: keepPreviousData },
  )

  const devices = devicesQuery.data?.devices ?? []
  const pagination = devicesQuery.data?.pagination
  const brands = brandsQuery.data?.filter((brand) => brand._count.devices > 0) ?? []
  const devicesPerBrand = new Map(brands.map((brand) => [brand.name, brand._count.devices]))
  const deviceCount = brands.reduce((sum, brand) => sum + brand._count.devices, 0)
  const isInBrandOrder = catalog.order === 'name' && !catalog.search && !socId
  const isUnderBrand = DEVICE_SORTS[catalog.order].sortField === 'brand'
  const hasShortcuts = isInBrandOrder && catalog.page === 1

  const myDevices = useMyDevices()
  const mostReportedQuery = api.devices.trendingSummary.useQuery({ limit: MOST_REPORTED_COUNT })
  const mostReported = mostReportedQuery.data?.allTime ?? []
  const isShortcutPending = mostReportedQuery.isPending || myDevices.isPending

  const [firstDevice] = hasShortcuts ? [...myDevices.devices, ...mostReported, ...devices] : devices
  const isFirstKnown = !hasShortcuts || !isShortcutPending
  const shownId = catalog.openId ?? (isWide && isFirstKnown ? (firstDevice?.id ?? null) : null)
  const { getRowProps } = useCatalogSections({
    sections: [
      { name: 'mine', entries: hasShortcuts ? myDevices.devices : [] },
      { name: 'mostReported', entries: hasShortcuts ? mostReported : [] },
      { name: 'all', entries: devices },
    ],
    shownId,
    getHref: catalog.getDetailHref,
  })

  useEffect(() => {
    if (!letterToShow.current) return
    showLetter(letterToShow.current)
    letterToShow.current = null
  }, [devicesQuery.data])

  function pickLetter({ letter, page }: BrandLetter) {
    if (page === catalog.page) return showLetter(letter)
    letterToShow.current = letter
    catalog.setPage(page)
  }

  function getHeading(device: (typeof devices)[number]) {
    const { sortField, sortDirection } = DEVICE_SORTS[catalog.order]
    if (sortField === 'listings') {
      return sortDirection === 'desc' ? 'Most reports first' : 'Fewest reports first'
    }
    if (sortField === 'modelName') return getFirstLetter(device.modelName)
    if (sortField === 'soc') return device.soc?.name ?? 'No chip'
    return device.brand.name
  }

  return (
    <CatalogLayout
      title={deviceCount > 0 ? `${deviceCount.toLocaleString('en')} devices` : 'Devices'}
      subtitle={
        brands.length > 0
          ? `Handhelds, phones and tablets from ${formatCountLabel('brand', brands.length)}.`
          : 'Handhelds, phones and tablets.'
      }
      openId={catalog.openId}
      backHref={catalog.getDetailHref(null)}
      backLabel="All devices"
      controls={
        <>
          <CatalogControls
            label="Search devices"
            placeholder="Search brands and models"
            catalog={catalog}
          />
          <Autocomplete
            aria-label="Chip"
            placeholder="All chips"
            searchPlaceholder="Search chips..."
            options={socOptions}
            value={socId}
            selectedOption={socQuery.data && toSocOption(socQuery.data)}
            onChange={(id) => catalog.setFilter('socId', id)}
          />
          {isInBrandOrder && (
            <BrandLetters letters={getBrandLetters(brands, PAGE_SIZE)} onPick={pickLetter} />
          )}
        </>
      }
      list={
        devicesQuery.isPending ? (
          <ListSkeleton rows={10} />
        ) : devicesQuery.isError ? (
          <LoadError
            title="The devices could not be loaded"
            error={devicesQuery.error}
            onRetry={() => devicesQuery.refetch()}
            isRetrying={devicesQuery.isRefetching}
          />
        ) : devices.length === 0 ? (
          <EmptyState title="No devices found" detail="Try another name or chip." />
        ) : (
          <>
            <CatalogGroups
              items={devices}
              getHeading={getHeading}
              totals={isInBrandOrder ? devicesPerBrand : undefined}
              before={
                hasShortcuts && (
                  <>
                    {myDevices.devices.length > 0 && (
                      <CatalogGroup title="My devices">
                        {myDevices.devices.map((device) => (
                          <ListRow
                            key={device.id}
                            {...getRowProps('mine', device.id)}
                            title={device.name}
                          />
                        ))}
                      </CatalogGroup>
                    )}
                    {mostReported.length > 0 && (
                      <CatalogGroup title="Most reported">
                        {mostReported.map((device) => (
                          <ListRow
                            key={device.id}
                            {...getRowProps('mostReported', device.id)}
                            title={`${device.brandName} ${device.modelName}`}
                            detail={device.socName}
                            trailing={<ReportCount count={device.recentListingCount} />}
                          />
                        ))}
                      </CatalogGroup>
                    )}
                  </>
                )
              }
            >
              {(device) => (
                <ListRow
                  key={device.id}
                  {...getRowProps('all', device.id)}
                  title={isUnderBrand ? device.modelName : brandedName(device)}
                  detail={DEVICE_SORTS[catalog.order].sortField === 'soc' ? null : device.soc?.name}
                  trailing={<ReportCount count={device._count.listings} />}
                />
              )}
            </CatalogGroups>
            {pagination && (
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
      detail={shownId && <DeviceDetail deviceId={shownId} />}
    />
  )
}
