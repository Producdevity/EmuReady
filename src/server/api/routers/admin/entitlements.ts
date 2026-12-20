import { AdminGrantEntitlementSchema, AdminRevokeEntitlementSchema } from '@/schemas/entitlements'
import {
  ListEntitlementsByUserSchema,
  ListEntitlementsSchema,
  EntitlementsStatsSchema,
} from '@/schemas/entitlementsAdmin'
import { createTRPCRouter, adminProcedure } from '@/server/api/trpc'
import { EntitlementsRepository } from '@/server/repositories/entitlements.repository'

export const adminEntitlementsRouter = createTRPCRouter({
  grant: adminProcedure.input(AdminGrantEntitlementSchema).mutation(async ({ ctx, input }) => {
    const repo = new EntitlementsRepository(ctx.prisma)
    return repo.grant(input.userId, input.source, {
      referenceId: input.referenceId,
      notes: input.notes,
    })
  }),

  revoke: adminProcedure.input(AdminRevokeEntitlementSchema).mutation(async ({ ctx, input }) => {
    const repo = new EntitlementsRepository(ctx.prisma)
    return repo.revoke(input.entitlementId, { requestingUserRole: ctx.session?.user.role })
  }),
  restore: adminProcedure.input(AdminRevokeEntitlementSchema).mutation(async ({ ctx, input }) => {
    const repo = new EntitlementsRepository(ctx.prisma)
    return repo.restore(input.entitlementId, { requestingUserRole: ctx.session?.user.role })
  }),
  listByUser: adminProcedure.input(ListEntitlementsByUserSchema).query(async ({ ctx, input }) => {
    const repo = new EntitlementsRepository(ctx.prisma)
    return repo.listByUser(input.userId)
  }),

  list: adminProcedure.input(ListEntitlementsSchema).query(async ({ ctx, input }) => {
    const repo = new EntitlementsRepository(ctx.prisma)
    const { items, total } = await repo.listForAdmin(input)

    return {
      items,
      pagination: {
        total,
        page: input.page,
        limit: input.limit,
        pages: Math.max(1, Math.ceil(total / input.limit)),
        hasNextPage: input.page * input.limit < total,
        hasPreviousPage: input.page > 1,
      },
    }
  }),

  stats: adminProcedure.input(EntitlementsStatsSchema).query(async ({ ctx }) => {
    const repo = new EntitlementsRepository(ctx.prisma)
    return repo.stats()
  }),
})
