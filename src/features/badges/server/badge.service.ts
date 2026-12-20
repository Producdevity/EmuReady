import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import {
  type AssignBadgeToUserSchema,
  type BulkAssignBadgesSchema,
  type BulkRemoveBadgesSchema,
  type CreateBadgeSchema,
  type GetBadgesSchema,
  type RemoveBadgeFromUserSchema,
  type UpdateBadgeSchema,
} from '@/schemas/badge'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { calculateOffset, paginate } from '@/server/utils/pagination'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm/client'
import { BadgeRepository } from './badge.repository'

type Viewer = { id: string; role: Role }

export class BadgeService {
  constructor(private readonly repository: BadgeRepository) {}

  async list(input: z.output<typeof GetBadgesSchema>) {
    const { limit, offset, page, search, isActive, sortField = 'createdAt' } = input
    const skip = calculateOffset({ page, offset }, limit)
    const { badges, total } = await this.repository.list({
      search,
      isActive,
      sortField,
      sortDirection: input.sortDirection ?? 'desc',
      take: limit,
      skip,
    })

    return {
      badges,
      pagination: paginate({ total, page: page ?? Math.floor(skip / limit) + 1, limit }),
    }
  }

  async byId(id: string) {
    const badge = await this.repository.findDetail(id)
    return badge ?? ResourceError.badge.notFound()
  }

  async create(creatorId: string, input: z.output<typeof CreateBadgeSchema>) {
    const existing = await this.repository.findIdByName(input.name)
    if (existing) return ResourceError.badge.alreadyExists(input.name)

    return this.repository.create({ ...input, createdBy: creatorId })
  }

  async update(input: z.output<typeof UpdateBadgeSchema>) {
    const { id, ...data } = input

    const existing = await this.repository.findForRename(id)
    if (!existing) return ResourceError.badge.notFound()

    if (data.name && data.name !== existing.name) {
      const nameTaken = await this.repository.findIdByName(data.name)
      if (nameTaken) return ResourceError.badge.alreadyExists(data.name)
    }

    return this.repository.update(id, data)
  }

  async delete(id: string) {
    const existing = await this.repository.findForDelete(id)
    if (!existing) return ResourceError.badge.notFound()

    const assignments = existing._count.userBadges
    if (assignments > 0) return ResourceError.badge.inUse(assignments)

    await this.repository.delete(id)
    return { success: true }
  }

  stats() {
    return this.repository.stats()
  }

  async assignToUser(assignerId: string, input: z.output<typeof AssignBadgeToUserSchema>) {
    const { userId, badgeId, notes, color } = input

    const user = await this.repository.findAssignableUser(userId)
    if (!user) return ResourceError.user.notInDatabase(userId)

    const badge = await this.repository.findForAssignment(badgeId)
    if (!badge) return ResourceError.badge.notFound()
    if (!badge.isActive) return ResourceError.badge.inactive()

    const existing = await this.repository.findAssignment(userId, badgeId)
    if (existing) return ResourceError.badge.alreadyAssigned()

    return this.repository.assign({ userId, badgeId, assignedBy: assignerId, notes, color })
  }

  async removeFromUser(input: z.output<typeof RemoveBadgeFromUserSchema>) {
    const { userId, userBadgeId } = input

    const assignment = await this.repository.findAssignmentOwner(userBadgeId)
    if (!assignment) return ResourceError.badge.notAssigned()

    if (assignment.userId !== userId) {
      return AppError.badRequest('User badge assignment does not belong to the specified user')
    }

    await this.repository.deleteAssignment(userBadgeId)
    return { success: true }
  }

  async listForUser(viewer: Viewer, userId: string) {
    if (userId !== viewer.id && !hasRolePermission(viewer.role, Role.ADMIN)) {
      return AppError.insufficientRole()
    }

    return this.repository.listActiveForUser(userId)
  }

  async bulkAssign(assignerId: string, input: z.output<typeof BulkAssignBadgesSchema>) {
    const { userIds, badgeId, notes } = input

    const badge = await this.repository.findForAssignment(badgeId)
    if (!badge) return ResourceError.badge.notFound()
    if (!badge.isActive) return ResourceError.badge.inactive()

    if ((await this.repository.countUsers(userIds)) !== userIds.length) {
      return AppError.badRequest('One or more users not found')
    }

    const alreadyAssigned = new Set(await this.repository.assignedUserIds(userIds, badgeId))
    const newUserIds = userIds.filter((id) => !alreadyAssigned.has(id))
    if (newUserIds.length === 0) {
      return AppError.badRequest('All selected users already have this badge')
    }

    const assignedCount = await this.repository.assignMany(
      newUserIds.map((userId) => ({ userId, badgeId, assignedBy: assignerId, notes })),
    )

    return { success: true, assignedCount, skippedCount: userIds.length - assignedCount }
  }

  async bulkRemove(input: z.output<typeof BulkRemoveBadgesSchema>) {
    const removedCount = await this.repository.removeMany(input.userIds, input.badgeId)
    return { success: true, removedCount }
  }
}

export function createBadgeService(prisma: PrismaRepositoryClient): BadgeService {
  return new BadgeService(new BadgeRepository(prisma))
}
