import { AppError, ResourceError } from '@/lib/errors'
import { PLAY_CLAIM_SELECT, playOrderClaimsWhere } from '@/server/persistence/entitlements.prisma'
import { isRetryableTransactionError } from '@/server/utils/prisma-errors'
import { hasRolePermission } from '@/utils/permissions'
import { EntitlementSource, EntitlementStatus, Prisma, Role } from '@orm/client'
import { BaseRepository } from './base.repository'

export class EntitlementsRepository extends BaseRepository {
  static readonly includes = {
    minimal: {} satisfies Prisma.EntitlementInclude,
  } as const

  async listActiveByUser(userId: string) {
    return this.prisma.entitlement.findMany({
      where: { userId, status: EntitlementStatus.ACTIVE },
      orderBy: { grantedAt: 'asc' },
      include: EntitlementsRepository.includes.minimal,
    })
  }

  async eligible(userId: string): Promise<boolean> {
    const count = await this.prisma.entitlement.count({
      where: { userId, status: EntitlementStatus.ACTIVE },
    })
    return count > 0
  }

  async grant(
    userId: string,
    source: EntitlementSource,
    data?: { referenceId?: string; amountCents?: number; currency?: string; notes?: string },
  ) {
    if (!userId) return ResourceError.user.notFound()
    if (data?.referenceId) {
      const dup = await this.prisma.entitlement.findFirst({
        where: { source, referenceId: data.referenceId, status: EntitlementStatus.ACTIVE },
        select: { id: true, userId: true },
      })
      if (dup && dup.userId !== userId) {
        return AppError.conflict('Reference already claimed by another user')
      }
    }
    return this.handleDatabaseOperation(
      () =>
        this.prisma.entitlement.create({
          data: {
            userId,
            source,
            status: EntitlementStatus.ACTIVE,
            referenceId: data?.referenceId ?? null,
            amountCents: data?.amountCents ?? null,
            currency: data?.currency ?? null,
            notes: data?.notes ?? null,
          },
        }),
      'Entitlement',
    )
  }

  /** One order unlocks one account, once: a revoked order cannot be claimed again. */
  async claimPlayOrder(userId: string, orderId: string) {
    try {
      return await this.claimPlayOrderOnce(userId, orderId)
    } catch (error) {
      if (!isRetryableTransactionError(error)) throw error
      // A concurrent claim of the same order committed first; rerunning sees it.
      return this.claimPlayOrderOnce(userId, orderId)
    }
  }

  private claimPlayOrderOnce(userId: string, orderId: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const claims = await tx.entitlement.findMany({
          where: playOrderClaimsWhere(orderId),
          select: PLAY_CLAIM_SELECT,
        })
        if (claims.some((claim) => claim.userId !== userId)) {
          return AppError.conflict('This order is already linked to another account')
        }
        const active = claims.find((claim) => claim.status === EntitlementStatus.ACTIVE)
        if (active) return active
        if (claims.length > 0) {
          return AppError.forbidden('Access from this order was revoked. Contact support.')
        }
        return tx.entitlement.create({
          data: { userId, source: EntitlementSource.PLAY, referenceId: orderId },
          select: PLAY_CLAIM_SELECT,
        })
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    )
  }

  async revoke(entitlementId: string, options?: { requestingUserRole?: Role }) {
    if (!entitlementId) return AppError.notFound('Entitlement')
    const exists = await this.prisma.entitlement.findUnique({ where: { id: entitlementId } })
    if (!exists) return AppError.notFound('Entitlement')

    const canAdmin = hasRolePermission(options?.requestingUserRole, Role.ADMIN)
    if (!canAdmin) return AppError.forbidden('You do not have permission to revoke entitlements')

    return this.handleDatabaseOperation(
      () =>
        this.prisma.entitlement.update({
          where: { id: entitlementId },
          data: { status: EntitlementStatus.REVOKED, revokedAt: new Date() },
        }),
      'Entitlement',
    )
  }

  async restore(entitlementId: string, options?: { requestingUserRole?: Role }) {
    if (!entitlementId) return AppError.notFound('Entitlement')
    const exists = await this.prisma.entitlement.findUnique({ where: { id: entitlementId } })
    if (!exists) return AppError.notFound('Entitlement')

    const canAdmin = hasRolePermission(options?.requestingUserRole, Role.ADMIN)
    if (!canAdmin) return AppError.forbidden('You do not have permission to restore entitlements')

    if (exists.referenceId) {
      const conflict = await this.prisma.entitlement.findFirst({
        where: {
          id: { not: entitlementId },
          source: exists.source,
          referenceId: exists.referenceId,
          status: EntitlementStatus.ACTIVE,
        },
        select: { id: true },
      })
      if (conflict) return AppError.conflict('Another active entitlement exists for this reference')
    }

    return this.handleDatabaseOperation(
      () =>
        this.prisma.entitlement.update({
          where: { id: entitlementId },
          data: { status: EntitlementStatus.ACTIVE, revokedAt: null },
        }),
      'Entitlement',
    )
  }
}
