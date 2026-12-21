import { auth } from '@clerk/nextjs/server'
import { createAccountSessionService } from '@/features/accounts/server/account-session.service'
import { RevokeSessionSchema } from '@/schemas/account'
import { createTRPCRouter, protectedProcedure } from '@/server/api/trpc'

export const accountRouter = createTRPCRouter({
  getSessions: protectedProcedure.query(async ({ ctx }) => {
    const { sessionId } = await auth()
    return createAccountSessionService(ctx.prisma).listActive(ctx.session.user.id, sessionId)
  }),

  revokeSession: protectedProcedure
    .input(RevokeSessionSchema)
    .mutation(({ ctx, input }) =>
      createAccountSessionService(ctx.prisma).revoke(ctx.session.user.id, input.sessionId),
    ),
})
