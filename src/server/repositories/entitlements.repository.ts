import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import { type ListEntitlementsSchema } from '@/schemas/entitlementsAdmin'
import {
  ENTITLEMENT_ID_SELECT,
  ENTITLEMENT_OWNER_SELECT,
  ENTITLEMENT_REFERENCE_SELECT,
  ENTITLEMENT_WITH_USER_INCLUDE,
  PLAY_CLAIM_SELECT,
  entitlementAdminListOrderBy,
  entitlementAdminListWhere,
  playOrderClaimsWhere,
} from '@/server/persistence/entitlements.prisma'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { isRetryableTransactionError } from '@/server/utils/prisma-errors'
import { withRetryTransaction } from '@/server/utils/transactions'
import { roleIncludesRole } from '@/utils/permission-system'
import { EntitlementSource, EntitlementStatus, Prisma, Role, type PrismaClient } from '@orm/client'
import { BaseRepository } from './base.repository'

export class EntitlementsRepository extends BaseRepository {
  constructor(protected override readonly prisma: PrismaClient) {
    super(prisma)
  }

  static readonly includes = {
    minimal: {} satisfies Prisma.EntitlementInclude,
  } as const

  async listActiveByUser(userId: string) {
    return this.prisma.entitlement.findMany({
      where: { userId, status: EntitlementStatus.ACTIVE },
      orderBy: { grantedAt: Prisma.SortOrder.asc },
      include: EntitlementsRepository.includes.minimal,
    })
  }

  listByUser(userId: string) {
    return this.prisma.entitlement.findMany({
      where: { userId },
      orderBy: { grantedAt: Prisma.SortOrder.desc },
    })
  }

  async hasActiveFromSource(userId: string, source: EntitlementSource) {
    const entitlement = await this.prisma.entitlement.findFirst({
      where: { userId, source, status: EntitlementStatus.ACTIVE },
      select: ENTITLEMENT_ID_SELECT,
    })
    return entitlement !== null
  }

  async listForAdmin(query: z.output<typeof ListEntitlementsSchema>) {
    const where = entitlementAdminListWhere(query)
    const pagination = resolvePagination(query)
    const [total, items] = await Promise.all([
      this.prisma.entitlement.count({ where }),
      this.prisma.entitlement.findMany({
        where,
        include: ENTITLEMENT_WITH_USER_INCLUDE,
        orderBy: [
          entitlementAdminListOrderBy(query.sortField, query.sortDirection),
          { id: Prisma.SortOrder.asc },
        ],
        skip: pagination.skip,
        take: pagination.take,
      }),
    ])
    return { items, pagination: paginationResult(total, pagination) }
  }

  async stats() {
    const [total, active, revoked, bySource] = await Promise.all([
      this.prisma.entitlement.count(),
      this.prisma.entitlement.count({ where: { status: EntitlementStatus.ACTIVE } }),
      this.prisma.entitlement.count({ where: { status: EntitlementStatus.REVOKED } }),
      this.prisma.entitlement.groupBy({ by: ['source'], _count: { source: true } }),
    ])
    const sourceCounts = Object.fromEntries(bySource.map((g) => [g.source, g._count.source]))
    return { total, active, revoked, sourceCounts }
  }

  upsertExternalAccount(account: {
    userId: string
    provider: string
    externalId: string
    email?: string | null
    data: Prisma.InputJsonValue
  }) {
    return this.prisma.externalAccount.upsert({
      where: {
        provider_externalId: { provider: account.provider, externalId: account.externalId },
      },
      update: {
        userId: account.userId,
        email: account.email ?? undefined,
        data: account.data,
      },
      create: {
        userId: account.userId,
        provider: account.provider,
        externalId: account.externalId,
        email: account.email ?? null,
        data: account.data,
      },
    })
  }

  recordProcessedWebhookEvent(event: {
    source: EntitlementSource
    eventId: string
    payload: Prisma.InputJsonValue
  }) {
    return this.prisma.webhookEvent.create({ data: { ...event, status: 'PROCESSED' } })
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
    return this.handleDatabaseOperation(
      () =>
        this.serializable(async (tx) => {
          if (data?.referenceId) {
            const dup = await tx.entitlement.findFirst({
              where: { source, referenceId: data.referenceId, status: EntitlementStatus.ACTIVE },
              select: ENTITLEMENT_OWNER_SELECT,
            })
            if (dup && dup.userId !== userId) {
              return AppError.conflict('Reference already claimed by another user')
            }
          }
          return tx.entitlement.create({
            data: {
              userId,
              source,
              status: EntitlementStatus.ACTIVE,
              referenceId: data?.referenceId ?? null,
              amountCents: data?.amountCents ?? null,
              currency: data?.currency ?? null,
              notes: data?.notes ?? null,
            },
          })
        }),
      'Entitlement',
    )
  }

  /** One order unlocks one account, once: a revoked order cannot be claimed again. */
  claimPlayOrder(userId: string, orderId: string) {
    return this.serializable(async (tx) => {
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
    })
  }

  async revoke(entitlementId: string, options?: { requestingUserRole?: Role }) {
    if (!roleIncludesRole(options?.requestingUserRole, Role.ADMIN)) {
      return AppError.forbidden('You do not have permission to revoke entitlements')
    }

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
    if (!roleIncludesRole(options?.requestingUserRole, Role.ADMIN)) {
      return AppError.forbidden('You do not have permission to restore entitlements')
    }

    return this.handleDatabaseOperation(
      () =>
        this.serializable(async (tx) => {
          const entitlement = await tx.entitlement.findUnique({
            where: { id: entitlementId },
            select: ENTITLEMENT_REFERENCE_SELECT,
          })
          if (!entitlement) return AppError.notFound('Entitlement')

          if (entitlement.referenceId) {
            const conflict = await tx.entitlement.findFirst({
              where: {
                id: { not: entitlementId },
                source: entitlement.source,
                referenceId: entitlement.referenceId,
                status: EntitlementStatus.ACTIVE,
              },
              select: ENTITLEMENT_ID_SELECT,
            })
            if (conflict) {
              return AppError.conflict('Another active entitlement exists for this reference')
            }
          }

          return tx.entitlement.update({
            where: { id: entitlementId },
            data: { status: EntitlementStatus.ACTIVE, revokedAt: null },
          })
        }),
      'Entitlement',
    )
  }

  private async serializable<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
    try {
      return await withRetryTransaction(this.prisma, operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      })
    } catch (error) {
      if (isRetryableTransactionError(error)) {
        return AppError.conflict('This access changed while saving. Try again.')
      }
      throw error
    }
  }
}
