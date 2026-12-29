import { type ListingType } from '@/schemas/common'
import { type getReportForSEO } from '@/server/db/seo-queries'
import getGameImageUrl from '@/utils/images/getGameImageUrl'

type PublicReport = NonNullable<Awaited<ReturnType<typeof getReportForSEO>>>

/** The part of a report that is the same for every viewer, shown until the whole report has loaded. */
export function getReportPreview(reportType: ListingType, report: PublicReport) {
  if (report.game.isErotic) return undefined

  return {
    reportType,
    createdAt: report.createdAt,
    game: { id: report.gameId, title: report.game.title, cover: getGameImageUrl(report.game) },
    hardwareName: report.hardware.ratedPart,
    performance: report.performance,
  }
}

export type ReportPreview = NonNullable<ReturnType<typeof getReportPreview>>
