import { type z } from 'zod'
import {
  type GetUserByIdSchema,
  type GetAllUsersSchema,
  type SearchUsersSchema,
} from '@/features/users/shared/user.schemas'
import { AppError, ResourceError } from '@/lib/errors'
import { recordRoleChanged } from '@/server/notifications/events/user-events'
import { PrismaWriteRepository } from '@/server/persistence/prisma.repository'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import {
  aggregateContributions,
  getTopContributorsRaw,
  getUserContributionBreakdown,
  type ContributorTimeframe,
} from '@/server/services/contributors.service'
import {
  paginationResult,
  resolvePagination,
  type ResolvedPagination,
} from '@/server/utils/pagination'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { reportCount } from '@/utils/report-count'
import { Prisma, Role } from '@orm'
import { getAdminUserIdsByActivityCount, lockUserRole } from '@orm/sql'
import { displayNameOwner } from './display-name'
import {
  adminUserQuery,
  adminUserSearchPatterns,
  searchedUserId,
  profileActivityWhere,
  profileCountsWhere,
  PUBLIC_ACTIVITY_VISIBILITY,
  userSearchWhere,
  type ActivityVisibility,
  type ProfileActivityFilters,
  type ProfileVisibility,
} from './persistence/user-query.prisma'
import * as selects from './persistence/user.prisma'

type WriteContext = 'update' | 'changeRole'
type ProfileQuery = z.output<typeof GetUserByIdSchema>
type ProfileReportsQuery = ProfileActivityFilters &
  Pick<ProfileQuery, 'listingsPage' | 'listingsLimit'>
type ProfilePcReportsQuery = ProfileActivityFilters &
  Pick<ProfileQuery, 'pcListingsPage' | 'pcListingsLimit'>

const ROLE_PUBLISH_TIMEOUT_MS = 15_000

type ActivityMetric = 'votes' | 'reports' | 'comments'

const ACTIVITY_SORT_METRICS: Partial<
  Record<NonNullable<NonNullable<z.output<typeof GetAllUsersSchema>>['sortField']>, ActivityMetric>
> = { votesCount: 'votes', listingsCount: 'reports', commentsCount: 'comments' }

export class UserRepository extends PrismaWriteRepository<WriteContext> {
  protected translateWriteError(error: unknown, action: WriteContext): never {
    if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND)) {
      throw action === 'changeRole'
        ? ResourceError.user.roleChanged()
        : ResourceError.user.notFound()
    }
    if (isPrismaError(error, PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION)) {
      throw AppError.conflict('A user with this email or username already exists')
    }
    throw AppError.databaseError(`User ${action}`)
  }

  // Applies only while the user still has oldRole, so a concurrent change is reported instead of
  // overwritten and the recorded event names the role that was actually replaced.
  async changeRole(input: Parameters<typeof recordRoleChanged>[1]): Promise<void> {
    await this.executeWrite(
      () =>
        this.inTransaction(async (tx) => {
          await tx.user.update({
            where: { id: input.userId, role: input.oldRole },
            data: { role: input.newRole },
          })
          await recordRoleChanged(tx, input)
        }),
      'changeRole',
    )
  }

  // Clerk is written while the row is locked, so a slow sync cannot land after a newer role change
  // and leave Clerk on a role the database no longer has. Returns null when the user is gone.
  publishStoredRole(
    userId: string,
    publish: (stored: lockUserRole.Result) => Promise<void>,
  ): Promise<Role | null> {
    return this.inTransaction(
      async (tx) => {
        const [row] = await tx.$queryRawTyped(lockUserRole(userId))
        if (!row) return null
        await publish(row)
        return row.role
      },
      { timeout: ROLE_PUBLISH_TIMEOUT_MS },
    )
  }

  ownProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: selects.USER_OWN_PROFILE_SELECT,
    })
  }

  limitedProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: selects.limitedProfileSelect(profileCountsWhere(userId, PUBLIC_ACTIVITY_VISIBILITY)),
    })
  }

  publicProfile(input: z.output<typeof GetUserByIdSchema>, visibility: ProfileVisibility) {
    return this.prisma.user.findUnique({
      where: { id: input.userId },
      select: selects.publicProfileSelect(profileCountsWhere(input.userId, visibility)),
    })
  }

  mobileProfile(userId: string, visibility: ActivityVisibility) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: selects.mobileProfileSelect(profileCountsWhere(userId, visibility)),
    })
  }

  profileIdentity(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: selects.USER_PROFILE_IDENTITY_SELECT,
    })
  }

  profileAccessRecord(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: selects.profileAccessSelect(),
    })
  }

  async profileReports(input: ProfileReportsQuery, visibility: ProfileVisibility) {
    const where = profileActivityWhere(input, visibility).listings
    const pagination = resolvePagination({ page: input.listingsPage, limit: input.listingsLimit })
    const [items, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        select: selects.USER_PROFILE_REPORT_SELECT,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.listing.count({ where }),
    ])
    return { items, pagination: paginationResult(total, pagination) }
  }

  async profilePcReports(input: ProfilePcReportsQuery, visibility: ProfileVisibility) {
    const where = profileActivityWhere(input, visibility).pcListings
    const pagination = resolvePagination({
      page: input.pcListingsPage,
      limit: input.pcListingsLimit,
    })
    const [items, total] = await Promise.all([
      this.prisma.pcListing.findMany({
        where,
        select: selects.USER_PROFILE_PC_REPORT_SELECT,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.pcListing.count({ where }),
    ])
    return { items, pagination: paginationResult(total, pagination) }
  }

  async profileVotes(input: z.output<typeof GetUserByIdSchema>, visibility: ProfileVisibility) {
    const where = profileActivityWhere(input, visibility)
    const newestFirst = [{ createdAt: Prisma.SortOrder.desc }, { id: Prisma.SortOrder.desc }]
    const pagination = resolvePagination({ page: input.votesPage, limit: input.votesLimit })
    const newest = pagination.skip + pagination.take
    const [handheld, pc, handheldTotal, pcTotal] = await Promise.all([
      this.prisma.vote.findMany({
        where: where.votes,
        select: selects.USER_PROFILE_HANDHELD_VOTE_SELECT,
        orderBy: newestFirst,
        take: newest,
      }),
      this.prisma.pcListingVote.findMany({
        where: where.pcVotes,
        select: selects.USER_PROFILE_PC_VOTE_SELECT,
        orderBy: newestFirst,
        take: newest,
      }),
      this.prisma.vote.count({ where: where.votes }),
      this.prisma.pcListingVote.count({ where: where.pcVotes }),
    ])
    const items = [
      ...handheld.map((vote) => ({
        id: vote.id,
        value: vote.value,
        createdAt: vote.createdAt,
        report: { reportType: 'handheld' as const, ...vote.listing },
      })),
      ...pc.map((vote) => ({
        id: vote.id,
        value: vote.value,
        createdAt: vote.createdAt,
        report: { reportType: 'pc' as const, ...vote.pcListing },
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id))
      .slice(pagination.skip, newest)
    return { items, pagination: paginationResult(handheldTotal + pcTotal, pagination) }
  }

  async profileTrustActions(input: z.output<typeof GetUserByIdSchema>) {
    const where = { userId: input.userId }
    const pagination = resolvePagination({
      page: input.trustActionsPage,
      limit: input.trustActionsLimit,
    })
    const [items, total] = await Promise.all([
      this.prisma.trustActionLog.findMany({
        where,
        select: selects.USER_PROFILE_TRUST_ACTION_SELECT,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.trustActionLog.count({ where }),
    ])
    return { items, pagination: paginationResult(total, pagination) }
  }

  async profileFilterOptions(userId: string, visibility: ActivityVisibility) {
    const { listings, pcListings } = profileActivityWhere({ userId }, visibility)
    const emulatorQuery = {
      select: selects.USER_PROFILE_EMULATOR_SELECT,
      orderBy: { name: Prisma.SortOrder.asc },
    }
    const [emulators, pcEmulators, systems] = await Promise.all([
      this.prisma.emulator.findMany({ ...emulatorQuery, where: { listings: { some: listings } } }),
      this.prisma.emulator.findMany({
        ...emulatorQuery,
        where: { pcListings: { some: pcListings } },
      }),
      this.prisma.system.findMany({
        where: { games: { some: { listings: { some: listings } } } },
        select: { id: true, name: true },
        orderBy: { name: Prisma.SortOrder.asc },
      }),
    ])
    return { emulators, pcEmulators, systems }
  }

  /** The devices of the visible Handheld Reports, the most used first. */
  async profileDevices(userId: string, visibility: ProfileVisibility) {
    const groups = await this.prisma.listing.groupBy({
      by: ['deviceId'],
      where: profileActivityWhere({ userId }, visibility).listings,
      _count: { _all: true },
      orderBy: { _count: { deviceId: Prisma.SortOrder.desc } },
    })
    const devices = await this.prisma.device.findMany({
      where: { id: { in: groups.map((group) => group.deviceId) } },
      select: selects.USER_PROFILE_DEVICE_SELECT,
    })
    const deviceById = new Map(devices.map((device) => [device.id, device]))
    return groups.flatMap((group) => {
      const device = deviceById.get(group.deviceId)
      return device ? [{ ...device, count: group._count._all }] : []
    })
  }

  async profileRatings(
    filters: Pick<ProfileActivityFilters, 'userId' | 'listingsDevice'>,
    visibility: ProfileVisibility,
  ) {
    const [scales, groups] = await Promise.all([
      this.prisma.performanceScale.findMany({
        select: { id: true, rank: true, label: true },
        orderBy: { rank: Prisma.SortOrder.asc },
      }),
      this.prisma.listing.groupBy({
        by: ['performanceId'],
        where: profileActivityWhere(filters, visibility).listings,
        _count: { _all: true },
      }),
    ])
    const counts = new Map(groups.map((group) => [group.performanceId, group._count._all]))
    return scales.map(({ id, rank, label }) => ({ rank, label, count: counts.get(id) ?? 0 }))
  }

  async receivedReportVoteSummary(userId: string) {
    const groups = await Promise.all([
      this.prisma.vote.groupBy({
        by: ['value'],
        where: { listing: { authorId: userId, ...NOT_DELETED }, nullifiedAt: null },
        _count: { _all: true },
      }),
      this.prisma.pcListingVote.groupBy({
        by: ['value'],
        where: { pcListing: { authorId: userId, ...NOT_DELETED }, nullifiedAt: null },
        _count: { _all: true },
      }),
    ])
    return groups.flat().reduce(
      (totals, group) => ({
        total: totals.total + group._count._all,
        upvotes: totals.upvotes + (group.value ? group._count._all : 0),
        downvotes: totals.downvotes + (group.value ? 0 : group._count._all),
      }),
      { total: 0, upvotes: 0, downvotes: 0 },
    )
  }

  topContributors(timeframe: ContributorTimeframe, limit: number) {
    return getTopContributorsRaw(this.prisma, timeframe, limit)
  }

  lifetimeContributions(userIds: string[]) {
    return aggregateContributions(this.prisma, { userIds })
  }

  contributionBreakdown(userId: string) {
    return getUserContributionBreakdown(this.prisma, userId)
  }

  contributorUsers(userIds: string[]) {
    return this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: selects.USER_CONTRIBUTOR_SELECT,
    })
  }

  updateSource(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: selects.USER_UPDATE_SOURCE_SELECT,
    })
  }

  displayNameOwner(name: string, exceptUserId: string) {
    return displayNameOwner(this.prisma, name, exceptUserId)
  }

  updateProfile(userId: string, data: Prisma.UserUpdateInput) {
    return this.executeWrite(
      () =>
        this.prisma.user.update({
          where: { id: userId },
          data,
          select: selects.USER_UPDATE_RESULT_SELECT,
        }),
      'update',
    )
  }

  async listAdmin(input: z.output<typeof GetAllUsersSchema>) {
    const pagination = resolvePagination(input)
    const query = adminUserQuery(input)
    const metric =
      input.sortField && !searchedUserId(input.search)
        ? ACTIVITY_SORT_METRICS[input.sortField]
        : undefined
    const [records, total] = await Promise.all([
      metric
        ? this.adminUsersByActivityCount(input, metric, pagination)
        : this.prisma.user.findMany({
            ...query,
            select: selects.userAdminListSelect(),
            skip: pagination.skip,
            take: pagination.take,
          }),
      this.prisma.user.count({ where: query.where }),
    ])
    const users = records.map(({ userBans, ...record }) => ({
      ...record,
      isBanned: userBans.length > 0,
      _count: {
        listings: reportCount(record._count),
        votes: record._count.votes + record._count.pcListingVotes,
        comments: record._count.comments + record._count.pcListingComments,
        followers: record._count.followers,
        following: record._count.following,
      },
    }))
    return { users, pagination: paginationResult(total, pagination) }
  }

  private async adminUsersByActivityCount(
    input: z.output<typeof GetAllUsersSchema>,
    metric: ActivityMetric,
    pagination: ResolvedPagination,
  ) {
    const page = await this.prisma.$queryRawTyped(
      getAdminUserIdsByActivityCount(
        adminUserSearchPatterns(input.search),
        metric,
        input.sortDirection ?? Prisma.SortOrder.desc,
        pagination.skip,
        pagination.take,
        input.role ?? null,
        input.isBanned ?? null,
      ),
    )
    const ids = page.map((row) => row.id)
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: selects.userAdminListSelect(),
    })
    const byId = new Map(users.map((user) => [user.id, user]))
    return ids.flatMap((id) => byId.get(id) ?? [])
  }

  async statistics() {
    const [user, author, developer, moderator, admin, superAdmin, bannedUsers] = await Promise.all([
      this.prisma.user.count({ where: { role: Role.USER } }),
      this.prisma.user.count({ where: { role: Role.AUTHOR } }),
      this.prisma.user.count({ where: { role: Role.DEVELOPER } }),
      this.prisma.user.count({ where: { role: Role.MODERATOR } }),
      this.prisma.user.count({ where: { role: Role.ADMIN } }),
      this.prisma.user.count({ where: { role: Role.SUPER_ADMIN } }),
      this.prisma.user.count({
        where: {
          userBans: {
            some: { isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
          },
        },
      }),
    ])
    return {
      total: user + author + developer + moderator + admin + superAdmin,
      byRole: { user, author, developer, moderator, admin, superAdmin },
      bannedUsers,
    }
  }

  roleChangeTarget(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: selects.USER_ROLE_TARGET_SELECT,
    })
  }

  search(input: z.output<typeof SearchUsersSchema>) {
    return this.prisma.user.findMany({
      where: userSearchWhere(input),
      select: selects.USER_SEARCH_SELECT,
      orderBy: [{ name: Prisma.SortOrder.asc }, { email: Prisma.SortOrder.asc }],
      take: input.limit,
    })
  }
}
