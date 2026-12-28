import { PageWithMetadata } from '@/components/seo/PageWithMetadata'
import { generateStructuredData } from '@/lib/seo/metadata'
import { type ListingType } from '@/schemas/common'
import { getReportForSEO } from '@/server/db/seo-queries'
import { HandheldReportDetails } from './HandheldReportDetails'
import { PcReportDetails } from './PcReportDetails'

interface Props {
  reportType: ListingType
  params: Promise<{ id: string }>
}

export async function ReportDetailContent(props: Props) {
  const { id } = await props.params
  const report = await getReportForSEO(props.reportType, id)
  const details =
    props.reportType === 'handheld' ? (
      <HandheldReportDetails reportId={id} />
    ) : (
      <PcReportDetails reportId={id} />
    )

  if (!report) return details

  const structuredData = generateStructuredData('Review', {
    gameName: report.game.title,
    emulatorName: report.emulator.name,
    deviceName: report.hardware.name,
    authorName: report.author?.name || 'Anonymous',
    datePublished: report.createdAt.toISOString(),
    performanceRating: report.performance.rank,
    compatibilityNotes: report.notes || undefined,
  })

  return <PageWithMetadata structuredData={structuredData}>{details}</PageWithMetadata>
}
