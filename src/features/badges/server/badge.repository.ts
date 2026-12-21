import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type ResolvedPagination } from '@/server/utils/pagination'
import { Prisma } from '@orm/client'
import {
  ASSIGNABLE_USER_SELECT,
  BADGE_ACTIVATION_SELECT,
  BADGE_DETAIL_INCLUDE,
  BADGE_ID_SELECT,
  BADGE_RENAME_SELECT,
  BADGE_USAGE_SELECT,
  BADGE_WITH_CREATOR_INCLUDE,
  badgeListOrderBy,
  badgeListWhere,
  USER_BADGE_ASSIGNED_USER_SELECT,
  USER_BADGE_ASSIGNMENT_INCLUDE,
  USER_BADGE_ID_SELECT,
  USER_BADGE_OF_USER_INCLUDE,
  USER_BADGE_OWNER_SELECT,
  type BadgeListFilter,
  type BadgeSortField,
} from './persistence/badge.prisma'

export interface BadgeListQuery extends BadgeListFilter {
  sortField: BadgeSortField
  sortDirection: Prisma.SortOrder
  pagination: ResolvedPagination
}

export class BadgeRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async list(query: BadgeListQuery) {
    const where = badgeListWhere(query)
    const [badges, total] = await Promise.all([
      this.prisma.badge.findMany({
        where,
        include: BADGE_WITH_CREATOR_INCLUDE,
        orderBy: badgeListOrderBy(query.sortField, query.sortDirection),
        skip: query.pagination.skip,
        take: query.pagination.take,
      }),
      this.prisma.badge.count({ where }),
    ])
    return { badges, total }
  }

  findDetail(id: string) {
    return this.prisma.badge.findUnique({ where: { id }, include: BADGE_DETAIL_INCLUDE })
  }

  findIdByName(name: string) {
    return this.prisma.badge.findUnique({ where: { name }, select: BADGE_ID_SELECT })
  }

  findForRename(id: string) {
    return this.prisma.badge.findUnique({ where: { id }, select: BADGE_RENAME_SELECT })
  }

  findForDelete(id: string) {
    return this.prisma.badge.findUnique({ where: { id }, select: BADGE_USAGE_SELECT })
  }

  findForAssignment(id: string) {
    return this.prisma.badge.findUnique({ where: { id }, select: BADGE_ACTIVATION_SELECT })
  }

  create(data: Prisma.BadgeUncheckedCreateInput) {
    return this.prisma.badge.create({ data, include: BADGE_WITH_CREATOR_INCLUDE })
  }

  update(id: string, data: Prisma.BadgeUpdateInput) {
    return this.prisma.badge.update({ where: { id }, data, include: BADGE_WITH_CREATOR_INCLUDE })
  }

  async delete(id: string) {
    await this.prisma.badge.delete({ where: { id } })
  }

  async stats() {
    const [total, active, inactive, totalAssignments] = await Promise.all([
      this.prisma.badge.count(),
      this.prisma.badge.count({ where: { isActive: true } }),
      this.prisma.badge.count({ where: { isActive: false } }),
      this.prisma.userBadge.count(),
    ])
    return { total, active, inactive, totalAssignments }
  }

  findAssignableUser(userId: string) {
    return this.prisma.user.findUnique({ where: { id: userId }, select: ASSIGNABLE_USER_SELECT })
  }

  countUsers(userIds: string[]) {
    return this.prisma.user.count({ where: { id: { in: userIds } } })
  }

  findAssignment(userId: string, badgeId: string) {
    return this.prisma.userBadge.findUnique({
      where: { userId_badgeId: { userId, badgeId } },
      select: USER_BADGE_ID_SELECT,
    })
  }

  findAssignmentOwner(userBadgeId: string) {
    return this.prisma.userBadge.findUnique({
      where: { id: userBadgeId },
      select: USER_BADGE_OWNER_SELECT,
    })
  }

  assign(data: Prisma.UserBadgeUncheckedCreateInput) {
    return this.prisma.userBadge.create({ data, include: USER_BADGE_ASSIGNMENT_INCLUDE })
  }

  async deleteAssignment(userBadgeId: string) {
    await this.prisma.userBadge.delete({ where: { id: userBadgeId } })
  }

  listActiveForUser(userId: string) {
    return this.prisma.userBadge.findMany({
      where: { userId, badge: { isActive: true } },
      include: USER_BADGE_OF_USER_INCLUDE,
      orderBy: { assignedAt: Prisma.SortOrder.desc },
    })
  }

  async assignedUserIds(userIds: string[], badgeId: string) {
    const assignments = await this.prisma.userBadge.findMany({
      where: { userId: { in: userIds }, badgeId },
      select: USER_BADGE_ASSIGNED_USER_SELECT,
    })
    return assignments.map((assignment) => assignment.userId)
  }

  async assignMany(data: Prisma.UserBadgeCreateManyInput[]) {
    const result = await this.prisma.userBadge.createMany({ data })
    return result.count
  }

  async removeMany(userIds: string[], badgeId: string) {
    const result = await this.prisma.userBadge.deleteMany({
      where: { userId: { in: userIds }, badgeId },
    })
    return result.count
  }
}
