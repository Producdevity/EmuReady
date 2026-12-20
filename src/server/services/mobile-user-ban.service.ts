import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import {
  type MobileAdminCreateUserBanSchema,
  type MobileAdminGetUserBansSchema,
  type MobileAdminUpdateUserBanSchema,
} from '@/schemas/mobile'
import { type RoleHolder } from '@/server/auth/actor'
import { recordUserBanned } from '@/server/notifications/events/user-events'
import { UserBansRepository } from '@/server/repositories/user-bans.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { canBanUser } from '@/utils/permission-system'
import { AuditAction, AuditEntityType, type PrismaClient } from '@orm/client'

class MobileUserBanService {
  constructor(private readonly bans: UserBansRepository) {}

  async page(input: z.output<typeof MobileAdminGetUserBansSchema>) {
    const pagination = resolvePagination(input)
    const { bans, total } = await this.bans.summaryPage({ isActive: input?.isActive, pagination })
    return { bans, pagination: paginationResult(total, pagination) }
  }

  async create(
    moderator: RoleHolder,
    input: z.output<typeof MobileAdminCreateUserBanSchema>,
    headers?: Headers,
  ) {
    const { userId, reason, expiresAt } = input

    const targetRole = await this.bans.getUserRole(userId)
    if (!targetRole) return ResourceError.user.notFound()

    const { isBanned } = await this.bans.checkBanStatus(userId)
    if (isBanned) return ResourceError.userBan.alreadyBanned()

    if (!canBanUser(moderator.role, targetRole)) {
      return ResourceError.userBan.cannotBanHigherRole()
    }

    if (expiresAt && new Date(expiresAt) <= new Date()) {
      return AppError.badRequest('Expiration date must be in the future')
    }

    const created = await this.bans.transaction(async (bans, tx) => {
      const ban = await bans.createActive({
        userId,
        reason,
        bannedById: moderator.id,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      })
      await recordUserBanned(tx, { userId, actorId: moderator.id, expiresAt: ban.expiresAt })
      return ban
    })
    void this.bans.audit({
      actorId: moderator.id,
      action: AuditAction.BAN,
      entityType: AuditEntityType.USER_BAN,
      entityId: created.id,
      targetUserId: userId,
      metadata: { reason, expiresAt },
      headers,
    })
    return created
  }

  async updateExpiry(
    moderator: RoleHolder,
    input: z.output<typeof MobileAdminUpdateUserBanSchema>,
    headers?: Headers,
  ) {
    const { banId, isActive, expiresAt } = input

    const ban = await this.bans.findWithTargetRole(banId)
    if (!ban) return ResourceError.userBan.notFound()

    if (!canBanUser(moderator.role, ban.user.role)) {
      return ResourceError.userBan.insufficientPermissions()
    }

    if (typeof isActive !== 'undefined') {
      return AppError.operationNotAllowed('Use lift endpoint to change ban status')
    }

    if (expiresAt && new Date(expiresAt) <= new Date()) {
      return AppError.badRequest('Expiration date must be in the future')
    }

    const updated = await this.bans.updateExpiry(banId, expiresAt ? new Date(expiresAt) : undefined)
    void this.bans.audit({
      actorId: moderator.id,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.USER_BAN,
      entityId: banId,
      targetUserId: updated.user.id,
      metadata: { fieldsUpdated: ['expiresAt'] },
      headers,
    })
    return updated
  }
}

export function createMobileUserBanService(prisma: PrismaClient) {
  return new MobileUserBanService(new UserBansRepository(prisma))
}
