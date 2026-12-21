import {
  ClaimPlayOrderSchema,
  LinkPatreonCallbackSchema,
  LinkPatreonStartSchema,
} from '@/schemas/entitlements'
import { createTRPCRouter, protectedProcedure } from '@/server/api/trpc'
import { createEntitlementService } from '@/server/services/entitlement.service'
import { createPatreonLinkService } from '@/server/services/patreon-link.service'

export const entitlementsRouter = createTRPCRouter({
  getMy: protectedProcedure.query(({ ctx }) =>
    createEntitlementService(ctx.prisma).listActive(ctx.session.user.id),
  ),

  claimPlayOrder: protectedProcedure
    .input(ClaimPlayOrderSchema)
    .mutation(async ({ ctx, input }) => {
      await createEntitlementService(ctx.prisma).claimPlayOrder(ctx.session.user.id, input.orderId)
      return { ok: true }
    }),

  linkPatreonStart: protectedProcedure
    .input(LinkPatreonStartSchema)
    .mutation(({ ctx }) =>
      createPatreonLinkService(ctx.prisma).start(ctx.session.user.id, ctx.headers),
    ),

  linkPatreonCallback: protectedProcedure
    .input(LinkPatreonCallbackSchema)
    .mutation(({ ctx, input }) =>
      createPatreonLinkService(ctx.prisma).complete(ctx.session.user.id, input, ctx.headers),
    ),
})
