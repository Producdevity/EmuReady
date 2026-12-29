'use client'

import Link from 'next/link'
import { useState } from 'react'
import { TIME_RANGES, type TimeRange } from '@/app/home/time-ranges'
import {
  EmptyState,
  List,
  ListRow,
  ListSkeleton,
  LoadError,
  Section,
  SegmentedControl,
} from '@/components/ui'
import { HOME_PAGE_LIMITS } from '@/data/constants'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { deviceHref } from '@/utils/catalog-address'

export function HomeDevices() {
  const [timeRange, setTimeRange] = useState<TimeRange>('thisMonth')
  const statisticsQuery = api.listings.statistics.useQuery()
  const devicesQuery = api.devices.trendingSummary.useQuery({
    limit: HOME_PAGE_LIMITS.TRENDING_DEVICES,
  })
  const devices = devicesQuery.data?.[timeRange] ?? []
  const deviceCount = statisticsQuery.data?.devices.toLocaleString('en')

  return (
    <Section
      title="Most reported devices"
      actions={
        <SegmentedControl
          label="Period"
          size="sm"
          options={TIME_RANGES}
          value={timeRange}
          onChange={setTimeRange}
          className="grid basis-full"
        />
      }
    >
      {devicesQuery.isPending ? (
        <ListSkeleton rows={HOME_PAGE_LIMITS.TRENDING_DEVICES} />
      ) : devices.length > 0 ? (
        <List>
          {devices.map((device) => (
            <ListRow
              key={device.id}
              href={deviceHref({ ...device, brand: { name: device.brandName } })}
              onClick={() =>
                trackEvent('select_content', {
                  content_type: 'device',
                  item_id: device.id,
                  content_source: 'home_trending_devices',
                  report_type: 'handheld',
                })
              }
              title={`${device.brandName} ${device.modelName}`}
              detail={device.socName}
              trailing={
                <span className="whitespace-nowrap text-soft tabular-nums">
                  {timeRange === 'allTime'
                    ? device.recentListingCount.toLocaleString('en')
                    : `${device.recentListingCount} new`}
                </span>
              }
            />
          ))}
        </List>
      ) : devicesQuery.isError ? (
        <LoadError
          title="The devices could not be loaded"
          error={devicesQuery.error}
          onRetry={() => devicesQuery.refetch()}
          isRetrying={devicesQuery.isRefetching}
          className="py-8"
        />
      ) : (
        <EmptyState title="No reports in this period" className="py-8" />
      )}
      <Link
        href="/devices"
        onClick={() =>
          trackEvent('navigation_click', {
            menu_item: 'View All Devices',
            nav_location: 'home_trending_devices',
          })
        }
        className="mt-3.5 inline-block font-semibold text-accent hover:underline"
      >
        {deviceCount ? `View all ${deviceCount} devices` : 'View all devices'}
      </Link>
    </Section>
  )
}
