import { type ListingType } from '@/schemas/common'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'

interface ListedReport {
  id: string
  authorId: string | null
  emulatorId: string
}

export type WithViewerState<Report> = Report & {
  userVote: boolean | null
  isVerifiedDeveloper: boolean
}

export class ReportViewerStateRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async annotate<Report extends ListedReport>(
    reportType: ListingType,
    reports: Report[],
    viewerId: string | null | undefined,
  ): Promise<WithViewerState<Report>[]> {
    const [votes, verifiedAuthors] = await Promise.all([
      this.viewerVotes(reportType, reports, viewerId),
      this.verifiedAuthors(reports),
    ])
    return reports.map((report) => ({
      ...report,
      userVote: votes.get(report.id) ?? null,
      isVerifiedDeveloper: verifiedAuthors.has(verifiedKey(report.authorId, report.emulatorId)),
    }))
  }

  private async viewerVotes(
    reportType: ListingType,
    reports: readonly ListedReport[],
    viewerId: string | null | undefined,
  ): Promise<Map<string, boolean>> {
    if (!viewerId || reports.length === 0) return new Map()
    const reportIds = reports.map((report) => report.id)
    if (reportType === 'handheld') {
      const votes = await this.prisma.vote.findMany({
        where: { userId: viewerId, listingId: { in: reportIds } },
        select: { listingId: true, value: true },
      })
      return new Map(votes.map((vote) => [vote.listingId, vote.value]))
    }
    const votes = await this.prisma.pcListingVote.findMany({
      where: { userId: viewerId, pcListingId: { in: reportIds } },
      select: { pcListingId: true, value: true },
    })
    return new Map(votes.map((vote) => [vote.pcListingId, vote.value]))
  }

  private async verifiedAuthors(reports: readonly ListedReport[]): Promise<Set<string>> {
    const pairs = reports.flatMap((report) =>
      report.authorId ? [{ userId: report.authorId, emulatorId: report.emulatorId }] : [],
    )
    if (pairs.length === 0) return new Set()
    const verified = await this.prisma.verifiedDeveloper.findMany({
      where: { OR: pairs },
      select: { userId: true, emulatorId: true },
    })
    return new Set(verified.map((developer) => verifiedKey(developer.userId, developer.emulatorId)))
  }
}

function verifiedKey(userId: string | null, emulatorId: string): string {
  return `${userId}:${emulatorId}`
}
