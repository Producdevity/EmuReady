import { subDays, subHours } from 'date-fns'
import {
  reviewableReportScope,
  type ReviewScope,
} from '@/features/reports/approval/server/report-approval.policy'
import {
  canSeeBannedAuthors,
  reportAuthorVisibilityWhere,
  type ReportViewer,
  type ReportWhere,
} from '@/features/reports/server/report-visibility.policy'
import { type TimeRange } from '@/schemas/activity'
import { type ListingType } from '@/schemas/common'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { activeBanWhere } from '@/server/persistence/user-bans.prisma'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { newest } from '@/server/utils/newest'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role, ReportStatus, ApprovalStatus, type PrismaClient, Prisma } from '@orm/client'

const PREVIEW_ITEMS_COUNT = 3
const CRITICAL_ACTIONS_COUNT = 5
const CONTENT_PREVIEW_LENGTH = 100
const PERCENTAGE_MULTIPLIER = 100
const FULL_PERCENTAGE = 100
const ZERO_PERCENTAGE = 0

export namespace ActivityTypes {
  export type RecentUser = {
    id: string
    name: string | null
    email: string
    profileImage: string | null
    role: Role
    createdAt: Date
  }

  export type RecentListing = {
    id: string
    type: ListingType
    gameTitle: string
    gameId: string
    deviceName?: string
    cpuName?: string
    gpuName?: string
    authorName: string | null
    authorId: string | null
    status: ApprovalStatus
    createdAt: Date
  }

  export type RecentComment = {
    id: string
    content: string
    listingId: string
    listingType: ListingType
    gameTitle: string
    authorName: string | null
    authorId: string
    createdAt: Date
  }

  export type RecentReport = {
    id: string
    type: 'listing' | 'pcListing'
    targetId: string
    reason: string
    description: string | null
    reporterName: string | null
    reporterId: string
    status: ReportStatus
    createdAt: Date
  }

  export type RecentBan = {
    id: string
    userId: string
    userName: string | null
    reason: string | null
    bannedBy: string | null
    expiresAt: Date | null
    createdAt: Date
  }

  export type PendingApproval = {
    id: string
    type: 'game' | 'listing' | 'pcListing'
    title: string
    submittedBy: string | null
    submittedById: string | null
    createdAt: Date
  }

  export type PlatformStats = {
    newUsersCount: number
    newUsersChange: number
    newListingsCount: number
    newListingsChange: number
    newPcListingsCount: number
    newPcListingsChange: number
    activeReportsCount: number
    pendingApprovalsCount: number
    pendingGamesCount: number
    pendingListingsCount: number
    pendingPcListingsCount: number
  }
}

const PENDING_REPORT_SELECT = {
  id: true,
  createdAt: true,
  game: { select: { title: true } },
  author: { select: { id: true, name: true } },
} as const

type PendingReportRecord = Prisma.ListingGetPayload<{ select: typeof PENDING_REPORT_SELECT }>

function pendingReport(
  report: PendingReportRecord,
  type: 'listing' | 'pcListing',
): ActivityTypes.PendingApproval {
  return {
    id: report.id,
    type,
    title: report.game.title,
    submittedBy: report.author?.name ?? null,
    submittedById: report.author?.id ?? null,
    createdAt: report.createdAt,
  }
}

export class ActivityService {
  private readonly verifiedDevelopers: VerifiedDeveloperRepository

  constructor(private readonly prisma: PrismaClient) {
    this.verifiedDevelopers = new VerifiedDeveloperRepository(prisma)
  }

  private getDateRange(timeRange: TimeRange): Date {
    const now = new Date()
    switch (timeRange) {
      case '24h':
        return subHours(now, 24)
      case '48h':
        return subHours(now, 48)
      case '7d':
        return subDays(now, 7)
      default:
        return subHours(now, 24)
    }
  }

  async getRecentUsers(
    timeRange: TimeRange,
    limit: number,
    userRole?: Role,
  ): Promise<ActivityTypes.RecentUser[]> {
    if (!roleIncludesRole(userRole, Role.MODERATOR)) return []

    const dateFrom = this.getDateRange(timeRange)

    return this.prisma.user.findMany({
      where: { createdAt: { gte: dateFrom } },
      select: {
        id: true,
        name: true,
        email: true,
        profileImage: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: Prisma.SortOrder.desc },
      take: limit,
    })
  }

  private async visibleReports(viewer: ReportViewer): Promise<ReportWhere> {
    const scope = await reviewableReportScope(viewer, this.verifiedDevelopers)
    return {
      ...NOT_DELETED,
      ...reportAuthorVisibilityWhere(viewer),
      ...(scope.kind === 'none' && { status: ApprovalStatus.APPROVED }),
      ...(scope.kind === 'emulators' && { emulatorId: { in: scope.emulatorIds } }),
    }
  }

  private recent(timeRange: TimeRange, limit: number) {
    return {
      where: { createdAt: { gte: this.getDateRange(timeRange) } },
      orderBy: [{ createdAt: Prisma.SortOrder.desc }, { id: Prisma.SortOrder.desc }],
      take: limit,
    }
  }

  async getRecentListings(
    timeRange: TimeRange,
    limit: number,
    viewer: ReportViewer,
  ): Promise<ActivityTypes.RecentListing[]> {
    const recent = this.recent(timeRange, limit)
    const query = { ...recent, where: { ...recent.where, ...(await this.visibleReports(viewer)) } }
    const fields = {
      ...PENDING_REPORT_SELECT,
      game: { select: { id: true, title: true } },
      status: true,
    } satisfies Prisma.ListingSelect
    const hardware = {
      select: { modelName: true, brand: { select: { name: true } } },
    } satisfies Prisma.ListingSelect['device']
    const [handheld, pc] = await Promise.all([
      this.prisma.listing.findMany({ ...query, select: { ...fields, device: hardware } }),
      this.prisma.pcListing.findMany({
        ...query,
        select: { ...fields, cpu: hardware, gpu: hardware },
      }),
    ])
    return newest(handheld, pc, limit).map((report) => ({
      id: report.id,
      gameTitle: report.game.title,
      gameId: report.game.id,
      authorName: report.author?.name ?? null,
      authorId: report.author?.id ?? null,
      status: report.status,
      createdAt: report.createdAt,
      ...('device' in report
        ? { type: 'handheld', deviceName: brandedName(report.device) }
        : { type: 'pc', cpuName: brandedName(report.cpu), gpuName: graphicsLabel(report.gpu) }),
    }))
  }

  async getRecentComments(
    timeRange: TimeRange,
    limit: number,
    viewer: ReportViewer,
  ): Promise<ActivityTypes.RecentComment[]> {
    const visible = await this.visibleReports(viewer)
    const recent = this.recent(timeRange, limit)
    const where = {
      ...recent.where,
      ...NOT_DELETED,
      ...(!canSeeBannedAuthors(viewer) && {
        user: {
          userBans: {
            none: activeBanWhere(),
          },
        },
      }),
    }
    const fields = {
      id: true,
      content: true,
      user: { select: { id: true, name: true } },
      createdAt: true,
    } satisfies Prisma.CommentSelect
    const report = {
      select: { id: true, game: { select: { title: true } } },
    } satisfies Prisma.CommentSelect['listing']
    const [handheld, pc] = await Promise.all([
      this.prisma.comment.findMany({
        ...recent,
        where: { ...where, listing: visible },
        select: { ...fields, listing: report },
      }),
      this.prisma.pcListingComment.findMany({
        ...recent,
        where: { ...where, pcListing: visible },
        select: { ...fields, pcListing: report },
      }),
    ])
    return newest(handheld, pc, limit).map((comment) => {
      const target = 'listing' in comment ? comment.listing : comment.pcListing
      return {
        id: comment.id,
        content:
          comment.content.substring(0, CONTENT_PREVIEW_LENGTH) +
          (comment.content.length > CONTENT_PREVIEW_LENGTH ? '…' : ''),
        listingId: target.id,
        listingType: 'listing' in comment ? 'handheld' : 'pc',
        gameTitle: target.game.title,
        authorName: comment.user.name,
        authorId: comment.user.id,
        createdAt: comment.createdAt,
      }
    })
  }

  async getRecentReports(
    timeRange: TimeRange,
    limit: number,
    userRole?: Role,
  ): Promise<ActivityTypes.RecentReport[]> {
    if (!roleIncludesRole(userRole, Role.MODERATOR)) return []
    const recent = this.recent(timeRange, limit)
    const where = { ...recent.where, status: { not: ReportStatus.RESOLVED } }
    const fields = {
      id: true,
      reason: true,
      description: true,
      status: true,
      createdAt: true,
      reportedBy: { select: { id: true, name: true } },
    } satisfies Prisma.ListingReportSelect
    const [handheld, pc] = await Promise.all([
      this.prisma.listingReport.findMany({
        ...recent,
        where: { ...where, listing: NOT_DELETED },
        select: { ...fields, listingId: true },
      }),
      this.prisma.pcListingReport.findMany({
        ...recent,
        where: { ...where, pcListing: NOT_DELETED },
        select: { ...fields, pcListingId: true },
      }),
    ])
    return newest(handheld, pc, limit).map((flag) => ({
      id: flag.id,
      type: 'listingId' in flag ? 'listing' : 'pcListing',
      targetId: 'listingId' in flag ? flag.listingId : flag.pcListingId,
      reason: flag.reason,
      description: flag.description,
      reporterName: flag.reportedBy.name,
      reporterId: flag.reportedBy.id,
      status: flag.status,
      createdAt: flag.createdAt,
    }))
  }

  async getRecentBans(
    timeRange: TimeRange,
    limit: number,
    userRole?: Role,
  ): Promise<ActivityTypes.RecentBan[]> {
    if (!roleIncludesRole(userRole, Role.MODERATOR)) {
      return []
    }

    const dateFrom = this.getDateRange(timeRange)

    const bans = await this.prisma.userBan.findMany({
      where: {
        createdAt: { gte: dateFrom },
        isActive: true,
      },
      include: {
        user: { select: { name: true } },
        bannedBy: { select: { name: true } },
      },
      orderBy: { createdAt: Prisma.SortOrder.desc },
      take: limit,
    })

    return bans.map((b: (typeof bans)[0]) => ({
      id: b.id,
      userId: b.userId,
      userName: b.user.name,
      reason: b.reason,
      bannedBy: b.bannedBy?.name ?? null,
      expiresAt: b.expiresAt,
      createdAt: b.createdAt,
    }))
  }

  async getCriticalActions(viewer: ReportViewer): Promise<ActivityTypes.PendingApproval[]> {
    const [games, reports] = await Promise.all([
      roleIncludesRole(viewer.role, Role.MODERATOR) ? this.pendingGames() : [],
      this.pendingReports(await reviewableReportScope(viewer, this.verifiedDevelopers)),
    ])
    return [...games, ...reports]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .slice(0, CRITICAL_ACTIONS_COUNT)
  }

  private async pendingGames(): Promise<ActivityTypes.PendingApproval[]> {
    const games = await this.prisma.game.findMany({
      where: { status: ApprovalStatus.PENDING },
      select: {
        id: true,
        title: true,
        createdAt: true,
        submitter: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: Prisma.SortOrder.asc },
      take: PREVIEW_ITEMS_COUNT,
    })
    return games.map((game) => ({
      id: game.id,
      type: 'game' as const,
      title: game.title,
      submittedBy: game.submitter?.name ?? null,
      submittedById: game.submitter?.id ?? '',
      createdAt: game.createdAt,
    }))
  }

  private async pendingReports(scope: ReviewScope): Promise<ActivityTypes.PendingApproval[]> {
    if (scope.kind === 'none') return []

    const where: ReportWhere = {
      ...NOT_DELETED,
      status: ApprovalStatus.PENDING,
      ...(scope.kind === 'emulators' && { emulatorId: { in: scope.emulatorIds } }),
    }
    const query = {
      where,
      select: PENDING_REPORT_SELECT,
      orderBy: { createdAt: Prisma.SortOrder.asc },
      take: PREVIEW_ITEMS_COUNT,
    } as const
    const [handheld, pc] = await Promise.all([
      this.prisma.listing.findMany(query),
      this.prisma.pcListing.findMany(query),
    ])
    return [
      ...handheld.map((report) => pendingReport(report, 'listing')),
      ...pc.map((report) => pendingReport(report, 'pcListing')),
    ]
  }

  async getPlatformStats(
    timeRange: TimeRange,
    viewer: ReportViewer,
  ): Promise<ActivityTypes.PlatformStats> {
    const dateFrom = this.getDateRange(timeRange)

    let previousDateFrom: Date
    const previousDateTo: Date = dateFrom

    switch (timeRange) {
      case '24h':
        previousDateFrom = subHours(previousDateTo, 24)
        break
      case '48h':
        previousDateFrom = subHours(previousDateTo, 48)
        break
      case '7d':
        previousDateFrom = subDays(previousDateTo, 7)
        break
    }

    const visible = await this.visibleReports(viewer)
    const active = { in: [ReportStatus.PENDING, ReportStatus.UNDER_REVIEW] }
    const [
      newUsers,
      newListings,
      newPcListings,
      activeReports,
      activePcReports,
      pendingGames,
      pendingListings,
      pendingPcListings,
    ] = await Promise.all([
      this.prisma.user.count({ where: { createdAt: { gte: dateFrom } } }),
      this.prisma.listing.count({ where: { createdAt: { gte: dateFrom }, ...NOT_DELETED } }),
      this.prisma.pcListing.count({ where: { createdAt: { gte: dateFrom }, ...NOT_DELETED } }),
      this.prisma.listingReport.count({ where: { status: active, listing: visible } }),
      this.prisma.pcListingReport.count({ where: { status: active, pcListing: visible } }),
      this.prisma.game.count({ where: { status: ApprovalStatus.PENDING } }),
      this.prisma.listing.count({ where: { status: ApprovalStatus.PENDING, ...NOT_DELETED } }),
      this.prisma.pcListing.count({ where: { status: ApprovalStatus.PENDING, ...NOT_DELETED } }),
    ])

    const [previousUsers, previousListings, previousPcListings] = await Promise.all([
      this.prisma.user.count({
        where: { createdAt: { gte: previousDateFrom, lt: previousDateTo } },
      }),
      this.prisma.listing.count({
        where: { createdAt: { gte: previousDateFrom, lt: previousDateTo }, ...NOT_DELETED },
      }),
      this.prisma.pcListing.count({
        where: { createdAt: { gte: previousDateFrom, lt: previousDateTo }, ...NOT_DELETED },
      }),
    ])

    const calculateChange = (current: number, previous: number): number => {
      if (previous === 0) return current > 0 ? FULL_PERCENTAGE : ZERO_PERCENTAGE
      return Math.round(((current - previous) / previous) * PERCENTAGE_MULTIPLIER)
    }

    return {
      newUsersCount: newUsers,
      newUsersChange: calculateChange(newUsers, previousUsers),
      newListingsCount: newListings,
      newListingsChange: calculateChange(newListings, previousListings),
      newPcListingsCount: newPcListings,
      newPcListingsChange: calculateChange(newPcListings, previousPcListings),
      activeReportsCount: activeReports + activePcReports,
      pendingApprovalsCount: pendingGames + pendingListings + pendingPcListings,
      pendingGamesCount: pendingGames,
      pendingListingsCount: pendingListings,
      pendingPcListingsCount: pendingPcListings,
    }
  }
}

export function createActivityService(prisma: PrismaClient): ActivityService {
  return new ActivityService(prisma)
}
