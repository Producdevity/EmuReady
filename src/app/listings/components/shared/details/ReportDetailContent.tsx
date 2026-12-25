import { PageWithMetadata } from '@/components/seo/PageWithMetadata'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { breadcrumbData, reportReviewData } from '@/lib/seo/structured-data'
import { type ListingType } from '@/schemas/common'
import { getReportForSEO } from '@/server/db/seo-queries'
import { HandheldReportDetails } from './HandheldReportDetails'
import { PcReportDetails } from './PcReportDetails'
import { getReportPreview } from './report-preview'

interface Props {
  reportType: ListingType
  params: Promise<{ id: string }>
}

export async function ReportDetailContent(props: Props) {
  const { id } = await props.params
  const report = await getReportForSEO(props.reportType, id)
  const preview = report ? getReportPreview(props.reportType, report) : undefined
  const details =
    props.reportType === 'handheld' ? (
      <HandheldReportDetails reportId={id} preview={preview} />
    ) : (
      <PcReportDetails reportId={id} preview={preview} />
    )

  if (!report) return details

  const { label, path } = REPORT_KINDS[props.reportType]
  const review = reportReviewData({
    path: reportHref(props.reportType, id),
    game: report.game,
    emulatorName: report.emulator.name,
    hardwareName: report.hardware.name,
    authorName: report.author?.name ?? 'Anonymous',
    createdAt: report.createdAt,
    notes: report.notes,
    performanceRank: report.performance.rank,
  })
  const breadcrumbs = breadcrumbData([
    { name: `${label}s`, path },
    { name: report.game.title, path: reportHref(props.reportType, id) },
  ])

  return <PageWithMetadata structuredData={[review, breadcrumbs]}>{details}</PageWithMetadata>
}
