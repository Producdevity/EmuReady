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
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { roleIncludesRole } from '@/utils/permission-system'
import {
  ApprovalStatus,
  Prisma,
  type PrismaClient,
  type ReportReason,
  ReportStatus,
  Role,
} from '@orm/client'

const PREVIEW_ITEMS_COUNT = 3
const CRITICAL_ACTIONS_COUNT = 5
const HALF_LIMIT_DIVIDER = 2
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
    reason: ReportReason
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

  async getRecentListings(
    timeRange: TimeRange,
    limit: number,
    viewer: ReportViewer,
  ): Promise<ActivityTypes.RecentListing[]> {
    const scope = await reviewableReportScope(viewer, this.verifiedDevelopers)
    const whereClause: ReportWhere = {
      createdAt: { gte: this.getDateRange(timeRange) },
      ...NOT_DELETED,
    }

    if (scope.kind === 'none') whereClause.status = ApprovalStatus.APPROVED
    if (scope.kind === 'emulators') whereClause.emulatorId = { in: scope.emulatorIds }

    const authorVisibility = reportAuthorVisibilityWhere(viewer)
    if (authorVisibility) whereClause.AND = [authorVisibility]

    const [handheldCount, pcCount] = await Promise.all([
      this.prisma.listing.count({ where: whereClause }),
      this.prisma.pcListing.count({ where: whereClause }),
    ])

    const totalCount = handheldCount + pcCount
    const handheldLimit =
      totalCount > 0 ? Math.round((handheldCount / totalCount) * limit) : Math.ceil(limit / 2)
    const pcLimit = limit - handheldLimit

    const [handheldListings, pcListings] = await Promise.all([
      this.prisma.listing.findMany({
        where: whereClause,
        select: {
          id: true,
          game: { select: { id: true, title: true } },
          device: { select: { modelName: true, brand: { select: { name: true } } } },
          author: { select: { id: true, name: true } },
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: Prisma.SortOrder.desc },
        take: handheldLimit,
      }),
      this.prisma.pcListing.findMany({
        where: whereClause,
        select: {
          id: true,
          game: { select: { id: true, title: true } },
          cpu: { select: { modelName: true, brand: { select: { name: true } } } },
          gpu: { select: { modelName: true, brand: { select: { name: true } } } },
          author: { select: { id: true, name: true } },
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: Prisma.SortOrder.desc },
        take: pcLimit,
      }),
    ])

    const combined: ActivityTypes.RecentListing[] = [
      ...handheldListings.map((listing) => ({
        id: listing.id,
        type: 'handheld' as const,
        gameTitle: listing.game.title,
        gameId: listing.game.id,
        deviceName: `${listing.device.brand.name} ${listing.device.modelName}`,
        cpuName: undefined,
        gpuName: undefined,
        authorName: listing.author?.name ?? null,
        authorId: listing.author?.id ?? null,
        status: listing.status,
        createdAt: listing.createdAt,
      })),
      ...pcListings.map((listing) => ({
        id: listing.id,
        type: 'pc' as const,
        gameTitle: listing.game.title,
        gameId: listing.game.id,
        deviceName: undefined,
        cpuName: brandedName(listing.cpu),
        gpuName: graphicsLabel(listing.gpu),
        authorName: listing.author?.name ?? null,
        authorId: listing.author?.id ?? null,
        status: listing.status,
        createdAt: listing.createdAt,
      })),
    ]

    return combined.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit)
  }

  async getRecentComments(
    timeRange: TimeRange,
    limit: number,
    viewer: ReportViewer,
  ): Promise<ActivityTypes.RecentComment[]> {
    const scope = await reviewableReportScope(viewer, this.verifiedDevelopers)
    if (scope.kind === 'emulators' && scope.emulatorIds.length === 0) return []

    const whereClause: Prisma.CommentWhereInput = {
      createdAt: { gte: this.getDateRange(timeRange) },
      deletedAt: null,
      listing: NOT_DELETED,
    }

    if (!canSeeBannedAuthors(viewer)) {
      whereClause.user = {
        userBans: {
          none: {
            isActive: true,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
        },
      }
    }

    if (scope.kind === 'emulators') {
      whereClause.listing = { ...NOT_DELETED, emulatorId: { in: scope.emulatorIds } }
    }

    const comments = await this.prisma.comment.findMany({
      where: whereClause,
      select: {
        id: true,
        content: true,
        listingId: true,
        listing: { select: { game: { select: { title: true } } } },
        user: { select: { id: true, name: true } },
        createdAt: true,
      },
      orderBy: { createdAt: Prisma.SortOrder.desc },
      take: limit,
    })

    return comments.map((c: (typeof comments)[0]) => ({
      id: c.id,
      content:
        c.content.substring(0, CONTENT_PREVIEW_LENGTH) +
        (c.content.length > CONTENT_PREVIEW_LENGTH ? '…' : ''),
      listingId: c.listingId,
      listingType: 'handheld' as const,
      gameTitle: c.listing.game.title,
      authorName: c.user.name,
      authorId: c.user.id,
      createdAt: c.createdAt,
    }))
  }

  async getRecentReports(
    timeRange: TimeRange,
    limit: number,
    userRole?: Role,
  ): Promise<ActivityTypes.RecentReport[]> {
    if (!roleIncludesRole(userRole, Role.MODERATOR)) {
      return []
    }

    const dateFrom = this.getDateRange(timeRange)
    const halfLimit = Math.ceil(limit / HALF_LIMIT_DIVIDER)

    const [listingReports, pcListingReports] = await Promise.all([
      this.prisma.listingReport.findMany({
        where: {
          listing: NOT_DELETED,
          createdAt: { gte: dateFrom },
          status: { not: ReportStatus.RESOLVED },
        },
        include: {
          reportedBy: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: Prisma.SortOrder.desc },
        take: halfLimit,
      }),
      this.prisma.pcListingReport.findMany({
        where: {
          pcListing: NOT_DELETED,
          createdAt: { gte: dateFrom },
          status: { not: ReportStatus.RESOLVED },
        },
        include: {
          reportedBy: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: Prisma.SortOrder.desc },
        take: halfLimit,
      }),
    ])

    const combined: ActivityTypes.RecentReport[] = [
      ...listingReports.map((r: (typeof listingReports)[0]) => ({
        id: r.id,
        type: 'listing' as const,
        targetId: r.listingId,
        reason: r.reason,
        description: r.description,
        reporterName: r.reportedBy.name,
        reporterId: r.reportedBy.id,
        status: r.status,
        createdAt: r.createdAt,
      })),
      ...pcListingReports.map((r: (typeof pcListingReports)[0]) => ({
        id: r.id,
        type: 'pcListing' as const,
        targetId: r.pcListingId,
        reason: r.reason,
        description: r.description,
        reporterName: r.reportedBy.name,
        reporterId: r.reportedBy.id,
        status: r.status,
        createdAt: r.createdAt,
      })),
    ]

    return combined.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, limit)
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

  async getPlatformStats(timeRange: TimeRange): Promise<ActivityTypes.PlatformStats> {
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

    const [
      newUsers,
      newListings,
      newPcListings,
      activeReports,
      pendingGames,
      pendingListings,
      pendingPcListings,
    ] = await Promise.all([
      this.prisma.user.count({ where: { createdAt: { gte: dateFrom } } }),
      this.prisma.listing.count({ where: { createdAt: { gte: dateFrom }, ...NOT_DELETED } }),
      this.prisma.pcListing.count({ where: { createdAt: { gte: dateFrom }, ...NOT_DELETED } }),
      this.prisma.listingReport.count({
        where: {
          status: { in: [ReportStatus.PENDING, ReportStatus.UNDER_REVIEW] },
          listing: NOT_DELETED,
        },
      }),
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
      activeReportsCount: activeReports,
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
