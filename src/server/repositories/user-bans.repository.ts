import { ResourceError } from '@/lib/errors'
import {
  AUTHOR_LISTING_REPORT_INCLUDE,
  AUTHOR_PC_LISTING_REPORT_INCLUDE,
  USER_BAN_REPORTS_LIMIT,
} from '@/server/persistence/user-ban-reports.prisma'
import {
  USER_BAN_SUMMARY_INCLUDE,
  USER_BAN_TARGET_ROLE_INCLUDE,
  USER_BANS_NEWEST_FIRST,
  userBansWhere,
} from '@/server/persistence/user-bans.prisma'
import { logAudit } from '@/server/services/audit.service'
import {
  paginationResult,
  resolvePagination,
  type ResolvedPagination,
} from '@/server/utils/pagination'
import { canBanUser } from '@/utils/permission-system'
import { Prisma, type Role, type UserBan } from '@orm/client'
import { BaseRepository } from './base.repository'

type BanWithDetails = UserBan & {
  user: {
    id: string
    name: string | null
    email: string
    profileImage: string | null
    role: Role
    createdAt: Date
  }
  bannedBy: { id: string; name: string | null; email: string }
  unbannedBy: { id: string; name: string | null; email: string } | null
}

type BanStatusDetailed = { isBanned: boolean; ban: BanWithDetails | null }
type BanStatusBasic = { isBanned: boolean; ban: UserBan | null }

export class UserBansRepository extends BaseRepository {
  static readonly includes = {
    default: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          profileImage: true,
          role: true,
          createdAt: true,
        },
      },
      bannedBy: { select: { id: true, name: true, email: true } },
      unbannedBy: { select: { id: true, name: true, email: true } },
    } satisfies Prisma.UserBanInclude,

    minimal: { bannedBy: { select: { name: true } } } satisfies Prisma.UserBanInclude,
  } as const

  async stats() {
    const [total, active, expired, permanent, temporary] = await Promise.all([
      this.prisma.userBan.count(),
      this.prisma.userBan.count({
        where: {
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      }),
      this.prisma.userBan.count({ where: { isActive: true, expiresAt: { lt: new Date() } } }),
      this.prisma.userBan.count({ where: { isActive: true, expiresAt: null } }),
      this.prisma.userBan.count({ where: { isActive: true, expiresAt: { not: null } } }),
    ])

    return { total, active, expired, permanent, temporary }
  }

  async checkBanStatus(userId: string, includeDetails: true): Promise<BanStatusDetailed>
  async checkBanStatus(userId: string, includeDetails?: false): Promise<BanStatusBasic>
  async checkBanStatus(userId: string, includeDetails = false) {
    const activeBanFilter = {
      userId,
      isActive: true,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    } satisfies Prisma.UserBanWhereInput

    if (includeDetails) {
      const ban = await this.prisma.userBan.findFirst({
        where: activeBanFilter,
        include: UserBansRepository.includes.default,
      })
      return { isBanned: !!ban, ban } as BanStatusDetailed
    }

    const ban = await this.prisma.userBan.findFirst({
      where: activeBanFilter,
    })
    return { isBanned: !!ban, ban } as BanStatusBasic
  }

  async create(data: {
    userId: string
    bannedById: string
    reason: string
    notes?: string | null
    expiresAt?: Date | null
  }) {
    const [bannerRole, targetRole] = await Promise.all([
      this.getUserRole(data.bannedById),
      this.getUserRole(data.userId),
    ])

    if (!bannerRole || !targetRole) throw ResourceError.user.notFound()

    if (!canBanUser(bannerRole, targetRole)) {
      throw ResourceError.userBan.insufficientPermissions()
    }

    return this.handleDatabaseOperation(
      () =>
        this.prisma.userBan.create({
          data: { ...data, isActive: true },
          include: UserBansRepository.includes.default,
        }),
      'UserBan',
    )
  }

  async update(id: string, data: Prisma.UserBanUpdateInput) {
    const ban = await this.byId(id)
    if (!ban) throw ResourceError.userBan.notFound()

    return this.handleDatabaseOperation(
      () =>
        this.prisma.userBan.update({
          where: { id },
          data,
          include: UserBansRepository.includes.default,
        }),
      'UserBan',
    )
  }

  async lift(id: string, unbannedById: string, unbannedNotes?: string) {
    const ban = await this.prisma.userBan.findUnique({
      where: { id },
      select: { notes: true },
    })

    if (!ban) throw ResourceError.userBan.notFound()

    const { count } = await this.handleDatabaseOperation(
      () =>
        this.prisma.userBan.updateMany({
          where: { id, isActive: true },
          data: {
            isActive: false,
            unbannedById,
            unbannedAt: new Date(),
            notes: unbannedNotes
              ? ban.notes
                ? `${ban.notes}\n\nUnban notes: ${unbannedNotes}`
                : `Unban notes: ${unbannedNotes}`
              : ban.notes,
          },
        }),
      'UserBan',
    )
    if (count === 0) return null

    const lifted = await this.prisma.userBan.findUnique({
      where: { id },
      include: UserBansRepository.includes.default,
    })
    if (!lifted) throw ResourceError.userBan.notFound()
    return lifted
  }

  // A ban that is not lifted keeps its nullified votes nullified, expired or not.
  async hasOtherVoteNullifyingBan(userId: string, banId: string) {
    const count = await this.prisma.userBan.count({
      where: { userId, id: { not: banId }, isActive: true, votesNullified: true },
    })
    return count > 0
  }

  async delete(id: string) {
    const ban = await this.byId(id)
    if (!ban) throw ResourceError.userBan.notFound()

    return this.handleDatabaseOperation(
      () => this.prisma.userBan.delete({ where: { id } }),
      'UserBan',
    )
  }

  async byId(id: string, includeDetails = false) {
    return this.prisma.userBan.findUnique({
      where: { id },
      include: includeDetails ? UserBansRepository.includes.default : undefined,
    })
  }

  async getUserRole(userId: string): Promise<Role | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    })
    return user?.role ?? null
  }

  async listByUserId(userId: string) {
    return this.prisma.userBan.findMany({
      where: {
        userId,
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: { createdAt: Prisma.SortOrder.desc },
    })
  }

  async list(params: {
    page?: number
    limit?: number
    search?: string
    isActive?: boolean
    sortField?: string
    sortDirection?: Prisma.SortOrder
  }) {
    const {
      search,
      isActive,
      sortField = 'createdAt',
      sortDirection = Prisma.SortOrder.desc,
    } = params
    const pagination = resolvePagination(params)

    const where: Prisma.UserBanWhereInput = {}

    if (isActive !== undefined) {
      where.isActive = isActive
    }

    if (search) {
      where.OR = [
        { user: { name: { contains: search, mode: Prisma.QueryMode.insensitive } } },
        { user: { email: { contains: search, mode: Prisma.QueryMode.insensitive } } },
        { reason: { contains: search, mode: Prisma.QueryMode.insensitive } },
        { notes: { contains: search, mode: Prisma.QueryMode.insensitive } },
      ]
    }

    const [bans, total] = await Promise.all([
      this.prisma.userBan.findMany({
        where,
        skip: pagination.skip,
        take: pagination.take,
        orderBy: { [sortField]: sortDirection },
        include: UserBansRepository.includes.default,
      }),
      this.prisma.userBan.count({ where }),
    ])

    return {
      bans,
      pagination: paginationResult(total, pagination),
    }
  }

  async summaryPage(input: { isActive?: boolean; pagination: ResolvedPagination }) {
    const where = userBansWhere(input.isActive)
    const [total, bans] = await Promise.all([
      this.prisma.userBan.count({ where }),
      this.prisma.userBan.findMany({
        where,
        include: USER_BAN_SUMMARY_INCLUDE,
        orderBy: USER_BANS_NEWEST_FIRST,
        skip: input.pagination.skip,
        take: input.pagination.take,
      }),
    ])
    return { bans, total }
  }

  createActive(data: {
    userId: string
    reason: string
    bannedById: string
    expiresAt: Date | null
  }) {
    return this.prisma.userBan.create({
      data: { ...data, isActive: true },
      include: USER_BAN_SUMMARY_INCLUDE,
    })
  }

  findWithTargetRole(id: string) {
    return this.prisma.userBan.findUnique({ where: { id }, include: USER_BAN_TARGET_ROLE_INCLUDE })
  }

  updateExpiry(id: string, expiresAt: Date | undefined) {
    return this.prisma.userBan.update({
      where: { id },
      data: { expiresAt },
      include: USER_BAN_SUMMARY_INCLUDE,
    })
  }

  transaction<T>(
    operation: (repository: UserBansRepository, tx: Prisma.TransactionClient) => Promise<T>,
  ) {
    return this.prisma.$transaction((tx) => operation(new UserBansRepository(tx), tx))
  }

  audit(params: Parameters<typeof logAudit>[1]) {
    return logAudit(this.prisma, params)
  }

  async authorReports(authorId: string) {
    const [listingReports, pcListingReports] = await Promise.all([
      this.prisma.listingReport.findMany({
        where: { listing: { authorId } },
        include: AUTHOR_LISTING_REPORT_INCLUDE,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        take: USER_BAN_REPORTS_LIMIT,
      }),
      this.prisma.pcListingReport.findMany({
        where: { pcListing: { authorId } },
        include: AUTHOR_PC_LISTING_REPORT_INCLUDE,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        take: USER_BAN_REPORTS_LIMIT,
      }),
    ])
    return { listingReports, pcListingReports }
  }
}
