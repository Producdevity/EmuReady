import { type ListingType } from '@/schemas/common'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  type VerifiedDeveloperPairs,
  type VerifiedDeveloperRepository,
} from '@/server/repositories/verified-developers.repository'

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
  constructor(
    prisma: PrismaRepositoryClient,
    private readonly verifiedDevelopers: VerifiedDeveloperRepository,
  ) {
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
      isVerifiedDeveloper: verifiedAuthors.has(report.authorId, report.emulatorId),
    }))
  }

  /** Active bans of the given authors, for viewers who may see banned authors. */
  async bannedAuthorIds(authorIds: readonly (string | null)[]): Promise<Set<string>> {
    const ids = [...new Set(authorIds.filter((id) => id !== null))]
    if (ids.length === 0) return new Set()
    const bans = await this.prisma.userBan.findMany({
      where: {
        userId: { in: ids },
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { userId: true },
      distinct: ['userId'],
    })
    return new Set(bans.map((ban) => ban.userId))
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
        where: { userId: viewerId, listingId: { in: reportIds }, nullifiedAt: null },
        select: { listingId: true, value: true },
      })
      return new Map(votes.map((vote) => [vote.listingId, vote.value]))
    }
    const votes = await this.prisma.pcListingVote.findMany({
      where: { userId: viewerId, pcListingId: { in: reportIds }, nullifiedAt: null },
      select: { pcListingId: true, value: true },
    })
    return new Map(votes.map((vote) => [vote.pcListingId, vote.value]))
  }

  private verifiedAuthors(reports: readonly ListedReport[]): Promise<VerifiedDeveloperPairs> {
    return this.verifiedDevelopers.verifiedPairs(
      reports.flatMap((report) =>
        report.authorId ? [{ userId: report.authorId, emulatorId: report.emulatorId }] : [],
      ),
    )
  }
}
