import {
  canSeeBannedAuthors,
  type ReportViewer,
} from '@/features/reports/server/report-visibility.policy'
import { type ListingType } from '@/schemas/common'
import { toReportView } from './persistence/report-list.prisma'
import { type ReportViewerStateRepository } from './report-viewer-state.repository'

export interface PresentableReport {
  id: string
  authorId: string | null
  emulatorId: string
  upvoteCount: number
  downvoteCount: number
  voteCount: number
  author: { id: string; name: string | null; profileImage: string | null } | null
}

export async function presentReports<Report extends PresentableReport>(
  viewerState: ReportViewerStateRepository,
  reportType: ListingType,
  records: Report[],
  viewer: ReportViewer,
) {
  const [annotated, bannedAuthorIds] = await Promise.all([
    viewerState.annotate(reportType, records, viewer.id),
    visibleBannedAuthorIds(viewerState, viewer, records),
  ])
  return annotated.map((report) => toReportView(report, bannedAuthorIds))
}

export async function visibleBannedAuthorIds(
  viewerState: ReportViewerStateRepository,
  viewer: ReportViewer,
  records: readonly { authorId: string | null }[],
): Promise<ReadonlySet<string>> {
  if (!canSeeBannedAuthors(viewer)) return new Set()
  return viewerState.bannedAuthorIds(records.map((record) => record.authorId))
}
