import { type Metadata } from 'next'
import { Suspense } from 'react'
import { ListingDetailSkeleton } from '@/app/listings/shared/components'
import { reportHref } from '@/data/report-kinds'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { type ListingType } from '@/schemas/common'
import { getReportForSEO } from '@/server/db/seo-queries'
import { ReportDetailContent } from './ReportDetailContent'

interface Props {
  reportType: ListingType
  params: Promise<{ id: string }>
}

const MISSING_REPORT_TITLES: Record<ListingType, string> = {
  handheld: 'Handheld Compatibility Report',
  pc: 'PC Compatibility Report',
}

export async function getReportDetailMetadata(props: Props): Promise<Metadata> {
  const { id } = await props.params
  const report = await getReportForSEO(props.reportType, id)
  const path = reportHref(props.reportType, id)

  if (!report) {
    return {
      ...generatePageMetadata(MISSING_REPORT_TITLES[props.reportType], undefined, path),
      robots: { index: false },
    }
  }

  return generatePageMetadata(
    `${report.game.title} on ${report.emulator.name}`,
    `${report.game.title} running on ${report.emulator.name} using ${report.hardware.description}. Performance: ${report.performance.label}`,
    path,
    report.game.imageUrl || undefined,
  )
}

export function ReportDetailPage(props: Props) {
  return (
    <Suspense fallback={<ListingDetailSkeleton variant={props.reportType} />}>
      <ReportDetailContent {...props} />
    </Suspense>
  )
}
