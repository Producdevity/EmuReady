'use client'

import Link from 'next/link'
import { useState } from 'react'
import { type HomeDevice, useHomeDevice } from '@/app/home/useHomeDevice'
import { EmptyState, LoadError, Section, SegmentedControl } from '@/components/ui'
import { HOME_PAGE_LIMITS } from '@/data/constants'
import { REPORT_KINDS } from '@/data/report-kinds'
import { filteredReportsHref } from '@/features/reports/list/shared/report-links'
import { api } from '@/lib/api'
import { ListingType } from '@/schemas/common'
import { HomeReportCard } from './HomeReportCard'
import { HomeReportGrid } from './HomeReportGrid'
import { HomeReportsSkeleton } from './HomeReportsSkeleton'

const KIND_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'handheld', label: 'Handheld' },
  { value: 'pc', label: 'PC' },
] as const

export function HomeNewestReports() {
  const [chosenType, setChosenType] = useState<ListingType | 'all'>('all')
  const { device: homeDevice, isOwnDevice } = useHomeDevice()
  const deviceQuery = api.listings.get.useQuery(
    { limit: HOME_PAGE_LIMITS.REPORTS, deviceIds: homeDevice ? [homeDevice.id] : [] },
    { enabled: homeDevice !== null },
  )
  // A device without reports gets the reports of all devices.
  const device = deviceQuery.data?.listings.length === 0 ? null : homeDevice
  const reportType = device ? 'handheld' : chosenType
  const featured = api.reports.featured.useQuery(undefined, { enabled: reportType === 'all' })
  const allHandheldQuery = api.listings.get.useQuery(
    { limit: HOME_PAGE_LIMITS.REPORTS },
    { enabled: reportType === 'handheld' && !device },
  )
  const handheldQuery = device ? deviceQuery : allHandheldQuery
  const pcQuery = api.pcListings.get.useQuery(
    { limit: HOME_PAGE_LIMITS.REPORTS },
    { enabled: reportType === 'pc' },
  )

  const query =
    reportType === 'all' ? featured : reportType === 'handheld' ? handheldQuery : pcQuery
  const reports =
    reportType === 'all'
      ? featured.data
      : reportType === 'handheld'
        ? handheldQuery.data?.listings.map((report) => ({
            ...report,
            upvoteCount: report.upVotes,
            voteCount: report.totalVotes,
            reportType: 'handheld' as const,
          }))
        : pcQuery.data?.pcListings.map((report) => ({
            ...report,
            upvoteCount: report.upVotes,
            voteCount: report.totalVotes,
            reportType: 'pc' as const,
          }))
  return (
    <Section
      title={device ? `New reports ${deviceText(device, isOwnDevice)}` : 'Newest reports'}
      actions={
        !device && (
          <SegmentedControl
            label="Kind of report"
            size="sm"
            options={KIND_OPTIONS}
            value={reportType}
            onChange={setChosenType}
            className="max-sm:grid max-sm:basis-full sm:-my-1.5"
          />
        )
      }
    >
      {query.isPending ? (
        <HomeReportsSkeleton />
      ) : reports && reports.length > 0 ? (
        <HomeReportGrid>
          {reports.map((report) => (
            <li key={report.reportType + report.id}>
              <HomeReportCard report={report} isHardwareShown={!device} />
            </li>
          ))}
        </HomeReportGrid>
      ) : query.isError ? (
        <LoadError
          title="The reports could not be loaded"
          error={query.error}
          onRetry={() => query.refetch()}
          isRetrying={query.isRefetching}
          className="py-8"
        />
      ) : (
        <EmptyState
          title={
            reportType === 'all' ? 'No reports yet' : `No ${REPORT_KINDS[reportType].label}s yet`
          }
          className="py-8"
        />
      )}
      <div className="mt-3.5 flex flex-wrap gap-4">
        {ListingType.options.map((type) => {
          const linkedDevice = type === 'handheld' ? device : null
          return (
            <Link
              key={type}
              className="font-semibold text-accent hover:underline"
              href={
                linkedDevice
                  ? filteredReportsHref(type, 'device', linkedDevice.id)
                  : REPORT_KINDS[type].path
              }
            >
              {linkedDevice
                ? `View reports ${deviceText(linkedDevice, isOwnDevice)}`
                : `View all ${REPORT_KINDS[type].label}s`}
            </Link>
          )
        })}
      </div>
    </Section>
  )
}

function deviceText(device: HomeDevice, isOwnDevice: boolean): string {
  return isOwnDevice ? 'for your device' : `on ${device.name}`
}
