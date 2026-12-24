'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  Cover,
  EmptyState,
  List,
  ListRow,
  ListSkeleton,
  PerformanceBadge,
  Section,
  SegmentedControl,
} from '@/components/ui'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import getGameImageUrl from '@/utils/images/getGameImageUrl'

const REPORT_COUNT = 6
const KIND_OPTIONS = [
  { value: 'handheld', label: 'Handheld' },
  { value: 'pc', label: 'PC' },
] as const

export function HomeNewestReports() {
  const [reportType, setReportType] = useState<ListingType>('handheld')
  const handheldQuery = api.listings.get.useQuery(
    { limit: REPORT_COUNT },
    { enabled: reportType === 'handheld' },
  )
  const pcQuery = api.pcListings.get.useQuery(
    { limit: REPORT_COUNT },
    { enabled: reportType === 'pc' },
  )

  const kind = REPORT_KINDS[reportType]
  const query = reportType === 'handheld' ? handheldQuery : pcQuery
  const reports =
    reportType === 'handheld'
      ? handheldQuery.data?.listings.map((report) => ({
          ...report,
          hardware: `${report.device.brand.name} ${report.device.modelName}`,
        }))
      : pcQuery.data?.pcListings.map((report) => ({
          ...report,
          hardware: (report.gpu ?? report.cpu).modelName,
        }))

  return (
    <Section
      title="Newest reports"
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
              detail={`${report.hardware}, ${report.emulator.name}`}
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
      ) : (
        <EmptyState
          title={query.isError ? 'The reports could not be loaded' : `No ${kind.label}s yet`}
          className="py-8"
        />
      )}
      <Link
        href={kind.path}
        className="mt-3.5 inline-block font-semibold text-accent hover:underline"
      >
        {`View all ${kind.label}s`}
      </Link>
    </Section>
  )
}
