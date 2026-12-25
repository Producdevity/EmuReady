'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useHomeDevice } from '@/app/home/useHomeDevice'
import {
  Cover,
  EmptyState,
  List,
  ListRow,
  ListSkeleton,
  LoadError,
  PerformanceBadge,
  Section,
  SegmentedControl,
} from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { brandedName } from '@/utils/hardware-label'
import getGameImageUrl from '@/utils/images/getGameImageUrl'

const REPORT_COUNT = 6
const KIND_OPTIONS = [
  { value: 'handheld', label: 'Handheld' },
  { value: 'pc', label: 'PC' },
] as const

export function HomeNewestReports() {
  const [reportType, setReportType] = useState<ListingType>('handheld')
  const { device, isPending } = useHomeDevice()
  const handheldQuery = api.listings.get.useQuery(
    { limit: REPORT_COUNT, ...(device && { deviceIds: [device.id] }) },
    { enabled: reportType === 'handheld' && !isPending },
  )
  const pcQuery = api.pcListings.get.useQuery(
    { limit: REPORT_COUNT },
    { enabled: reportType === 'pc' },
  )

  const kind = REPORT_KINDS[reportType]
  const chosenDevice = reportType === 'handheld' ? device : null
  const query = reportType === 'handheld' ? handheldQuery : pcQuery
  const reports =
    reportType === 'handheld'
      ? handheldQuery.data?.listings.map((report) => ({
          ...report,
          hardware: brandedName(report.device),
        }))
      : pcQuery.data?.pcListings.map((report) => ({
          ...report,
          hardware: (report.gpu ?? report.cpu).modelName,
        }))

  return (
    <Section
      title={chosenDevice ? `New reports on ${chosenDevice.name}` : 'Newest reports'}
      actions={
        <SegmentedControl
          label="Kind of report"
          size="sm"
          options={KIND_OPTIONS}
          value={reportType}
          onChange={setReportType}
        />
      }
    >
      {query.isPending ? (
        <ListSkeleton rows={REPORT_COUNT} />
      ) : reports && reports.length > 0 ? (
        <List>
          {reports.map((report) => (
            <ListRow
              key={report.id}
              href={reportHref(reportType, report.id)}
              leading={
                <Cover title={report.game.title} src={getGameImageUrl(report.game)} size="sm" />
              }
              title={report.game.title}
              detail={
                <>
                  {[
                    report.game.system.name,
                    ...(chosenDevice ? [] : [report.hardware]),
                    report.emulator.name,
                  ].join(', ')}
                  {report.totalVotes > 0 && (
                    <span className="block tabular-nums">
                      {`${report.upVotes} of ${report.totalVotes} found it helpful`}
                    </span>
                  )}
                </>
              }
              trailing={
                <PerformanceBadge
                  rank={report.performance.rank}
                  label={report.performance.label}
                  description={report.performance.description}
                />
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
          title={chosenDevice ? 'No reports for this device yet' : `No ${kind.label}s yet`}
          className="py-8"
        />
      )}
      <Link
        href={chosenDevice ? `${kind.path}?deviceIds=${chosenDevice.id}` : kind.path}
        className="mt-3.5 inline-block font-semibold text-accent hover:underline"
      >
        {`View all ${kind.label}s`}
      </Link>
    </Section>
  )
}
