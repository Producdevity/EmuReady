'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { useRef } from 'react'
import { CatalogHeader } from '@/components/catalog/CatalogHeader'
import { EmptyState, LoadError, Pagination, Skeleton } from '@/components/ui'
import { useRatingLabels } from '@/features/reports/browse/client/filters/useRatingLabels'
import {
  getPageLoadTime,
  useFirstPage,
} from '@/features/reports/browse/client/first-page/useFirstPage'
import {
  getDeviceListInput,
  readDeviceList,
} from '@/features/reports/hardware-results/shared/device-list-address'
import { useExistingPage } from '@/hooks/useExistingPage'
import { useMyDevices } from '@/hooks/useMyDevices'
import { useUrlParams } from '@/hooks/useUrlParams'
import { useUrlSearch } from '@/hooks/useUrlSearch'
import { api } from '@/lib/api'
import { type FirstDevicesPage } from '@/types/first-pages'
import { scrollToElement } from '@/utils/scroll-to-element'
import { formatCountLabel } from '@/utils/text'
import { setPageParam } from '@/utils/url-params'
import { ChipPanel } from './components/ChipPanel'
import { DeviceGroups } from './components/DeviceGroups'
import { DeviceResults } from './components/DeviceResults'
import { DevicesSkeleton } from './components/DevicesSkeleton'
import { MyDeviceCards } from './components/MyDeviceCards'

interface Props {
  firstPage: Promise<FirstDevicesPage | null>
}

export function DevicesPage(props: Props) {
  const first = useFirstPage(props.firstPage)
  const urlParams = useUrlParams()
  const [search, setSearch] = useUrlSearch(urlParams)
  const myDevices = useMyDevices()
  const listRef = useRef<HTMLDivElement>(null)

  const address = readDeviceList(urlParams.params)
  const input = getDeviceListInput(address)
  const isSent = first.answers(input)
  const listQuery = api.hardwareResults.devices.useQuery(input, {
    placeholderData: keepPreviousData,
    initialData: isSent ? first.page?.data : undefined,
    initialDataUpdatedAt: isSent ? getPageLoadTime : undefined,
  })
  const areGroupsSent = first.page?.grouping === address.grouping
  const groupsQuery = api.hardwareResults.deviceGroups.useQuery(
    { by: address.grouping },
    {
      placeholderData: keepPreviousData,
      initialData: areGroupsSent ? first.page?.groups : undefined,
      initialDataUpdatedAt: areGroupsSent ? getPageLoadTime : undefined,
    },
  )
  const labels = useRatingLabels(first.page?.scales)

  const list = first.shownPage?.data ?? listQuery.data
  const groups = first.shownPage?.groups ?? groupsQuery.data
  useExistingPage({
    page: list?.pagination.page ?? 1,
    pageCount: listQuery.isPlaceholderData ? undefined : list?.pagination.pages,
    onPageChange: (page) => urlParams.changeParams((next) => setPageParam(next, page)),
  })

  const failed = [listQuery, groupsQuery].find((query) => query.isError && !query.data)
  if (!failed && !(list && groups)) return <DevicesSkeleton />

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
      <CatalogHeader
        title="Devices"
        detail={
          groups &&
          `${formatCountLabel('device', groups.deviceCount)} from ${formatCountLabel('brand', groups.brandCount)}`
        }
        searchLabel="Search devices or chips"
        search={search}
        onSearch={setSearch}
      />
      {!list || !groups ? (
        <LoadError
          title="The devices could not be loaded"
          error={failed?.error}
          onRetry={() => {
            void listQuery.refetch()
            void groupsQuery.refetch()
          }}
          isRetrying={listQuery.isRefetching || groupsQuery.isRefetching}
        />
      ) : (
        <>
          {!address.search && (
            <div className="mt-6">
              {!first.shownPage && !myDevices.keepsServerRows ? (
                <Skeleton className="h-24 rounded-card" />
              ) : (
                <MyDeviceCards myDevices={myDevices} />
              )}
            </div>
          )}
          <div className="mt-8 grid grid-cols-1 items-start gap-x-7 gap-y-5 desk:mt-10 desk:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[14.75rem_minmax(0,1fr)] xl:gap-x-10">
            <DeviceGroups groups={groups} address={address} changeParams={urlParams.changeParams} />
            <div ref={listRef} className="min-w-0 scroll-mt-2">
              {list.chip && !address.search && <ChipPanel chip={list.chip} labels={labels} />}
              {list.devices.length === 0 ? (
                <EmptyState
                  title={
                    address.search
                      ? `No device found for “${address.search}”`
                      : 'No device has reports yet'
                  }
                  detail={address.search ? 'Search for a brand, a model or a chip.' : undefined}
                />
              ) : (
                <DeviceResults list={list} address={address} ownDevices={myDevices.devices} />
              )}
              <Pagination
                page={list.pagination.page}
                totalPages={list.pagination.pages}
                totalItems={list.pagination.total}
                itemsPerPage={list.pagination.limit}
                onPageChange={(page) => {
                  urlParams.changeParams((next) => setPageParam(next, page), { push: true })
                  scrollToElement(listRef.current, 'start')
                }}
              />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
