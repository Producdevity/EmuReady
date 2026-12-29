import { type Metadata } from 'next'
import { Suspense } from 'react'
import { reportHref } from '@/data/report-kinds'
import { generatePageMetadata, siteConfig } from '@/lib/seo/metadata'
import { type ListingType } from '@/schemas/common'
import { getReportForSEO } from '@/server/db/seo-queries'
import { ReportDetailContent } from './ReportDetailContent'
import { ReportDetailSkeleton } from './ReportDetailSkeleton'

interface Props {
  reportType: ListingType
  params: Promise<{ id: string }>
}

const COMPATIBILITY_REPORT: Record<ListingType, string> = {
  handheld: 'Handheld Compatibility Report',
  pc: 'PC Compatibility Report',
}

export async function getReportDetailMetadata(props: Props): Promise<Metadata> {
  const { id } = await props.params
  const report = await getReportForSEO(props.reportType, id)
  const path = reportHref(props.reportType, id)

  if (!report) {
    return {
      ...generatePageMetadata(COMPATIBILITY_REPORT[props.reportType], siteConfig.description, path),
      robots: { index: false },
    }
  }

  return generatePageMetadata(
    `${report.game.title} on ${report.hardware.name}, ${report.emulator.name}`,
    `Rating: ${report.performance.label}. ${COMPATIBILITY_REPORT[props.reportType]} for ${report.game.title} in ${report.emulator.name} on ${report.hardware.description}.`,
    path,
    report.game.imageUrl,
  )
}

export function ReportDetailPage(props: Props) {
  return (
    <Suspense fallback={<ReportDetailSkeleton />}>
      <ReportDetailContent {...props} />
    </Suspense>
  )
}
