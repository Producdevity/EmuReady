'use client'

import Link from 'next/link'
import { useState } from 'react'
import { type HomeDevice, useHomeDevice } from '@/app/home/useHomeDevice'
import { ReportDate } from '@/components/listings/ReportDate'
import {
  Cover,
  EmptyState,
  List,
  ListRow,
  ListSkeleton,
  LoadError,
  RatingMark,
  Section,
  SegmentedControl,
} from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { filteredReportsHref } from '@/features/reports/list/shared/report-links'
import { api } from '@/lib/api'
import { ListingType } from '@/schemas/common'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import getGameImageUrl from '@/utils/images/getGameImageUrl'
import { formatCountLabel } from '@/utils/text'

const REPORT_COUNT = 6
const KIND_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'handheld', label: 'Handheld' },
  { value: 'pc', label: 'PC' },
] as const

export function HomeNewestReports() {
  const [chosenType, setChosenType] = useState<ListingType | 'all'>('all')
  const { device: homeDevice, isOwnDevice } = useHomeDevice()
  const deviceQuery = api.listings.get.useQuery(
    { limit: REPORT_COUNT, deviceIds: homeDevice ? [homeDevice.id] : [] },
    { enabled: homeDevice !== null },
  )
  // A device without reports gets the reports of all devices.
  const device = deviceQuery.data?.listings.length === 0 ? null : homeDevice
  const reportType = device ? 'handheld' : chosenType
  const featured = api.reports.featured.useQuery(undefined, { enabled: reportType === 'all' })
  const allHandheldQuery = api.listings.get.useQuery(
    { limit: REPORT_COUNT },
    { enabled: reportType === 'handheld' && !device },
  )
  const handheldQuery = device ? deviceQuery : allHandheldQuery
  const pcQuery = api.pcListings.get.useQuery(
    { limit: REPORT_COUNT },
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
            reportType: 'handheld' as const,
          }))
        : pcQuery.data?.pcListings.map((report) => ({ ...report, reportType: 'pc' as const }))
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
        <ListSkeleton rows={reportType === 'all' ? 3 : REPORT_COUNT} hasCovers />
      ) : reports && reports.length > 0 ? (
        <List>
          {reports.map((report) => (
            <ListRow
              key={report.reportType + report.id}
              leading={
                <Cover title={report.game.title} src={getGameImageUrl(report.game)} size="sm" />
              }
              title={
                <Link className="hover:underline" href={reportHref(report.reportType, report.id)}>
                  {report.game.title}
                </Link>
              }
              detail={
                <>
                  <Link
                    className="hover:underline"
                    href={filteredReportsHref(report.reportType, 'system', report.game.system.id)}
                  >
                    {report.game.system.name}
                  </Link>
                  {', '}
                  {report.reportType === 'pc' ? (
                    <>
                      <Link
                        className="hover:underline"
                        href={filteredReportsHref('pc', 'cpu', report.cpu.id)}
                      >
                        {brandedName(report.cpu)}
                      </Link>
                      {' / '}
                      {report.gpu ? (
                        <Link
                          className="hover:underline"
                          href={filteredReportsHref('pc', 'gpu', report.gpu.id)}
                        >
                          {graphicsLabel(report.gpu)}
                        </Link>
                      ) : (
                        graphicsLabel(report.gpu)
                      )}
                      {', '}
                    </>
                  ) : (
                    !device && (
                      <>
                        <Link
                          className="hover:underline"
                          href={filteredReportsHref('handheld', 'device', report.device.id)}
                        >
                          {brandedName(report.device)}
                        </Link>
                        {', '}
                      </>
                    )
                  )}
                  <Link
                    className="hover:underline"
                    href={filteredReportsHref(report.reportType, 'emulator', report.emulator.id)}
                  >
                    {report.emulator.name}
                  </Link>
                  {', '}
                  <ReportDate date={report.createdAt} />
                  <span className="block tabular-nums">
                    {report.author ? (
                      <Link className="hover:underline" href={`/users/${report.author.id}`}>
                        {report.author.name ?? 'Anonymous'}
                      </Link>
                    ) : (
                      'Anonymous'
                    )}
                    {', '}
                    {'totalVotes' in report
                      ? report.totalVotes
                        ? `${report.upVotes} of ${report.totalVotes} found it helpful`
                        : '0 votes'
                      : report.voteCount
                        ? `${Math.round(report.successRate * 100)}% helpful, ${formatCountLabel('vote', report.voteCount)}`
                        : '0 votes'}
                    {', '}
                    {formatCountLabel('comment', report._count.comments)}
                  </span>
                </>
              }
              trailing={
                <Link
                  className="hover:underline"
                  href={filteredReportsHref(
                    report.reportType,
                    'performance',
                    report.performance.id,
                  )}
                >
                  <RatingMark performance={report.performance} />
                </Link>
              }
            />
          ))}
        </List>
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
