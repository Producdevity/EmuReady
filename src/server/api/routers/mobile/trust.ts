import { ResourceError } from '@/lib/errors'
import { getTrustLevel } from '@/lib/trust/config'
import { GetUserTrustInfoSchema, UserTrustInfoOutputSchema } from '@/schemas/trust'
import {
  createMobileTRPCRouter,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from '@/server/api/mobileContext'

export const mobileTrustRouter = createMobileTRPCRouter({
  /**
   * Get current user's trust score and level
   */
  myInfo: mobileProtectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.prisma.user.findUnique({
      where: { id: ctx.session.user.id },
      select: { trustScore: true },
    })

    if (!user) return ResourceError.user.notFound()

    return {
      trustScore: user.trustScore,
      trustLevel: getTrustLevel(user.trustScore),
    }
  }),

  /**
   * Get trust info for a specific user (public)
   */
  userInfo: mobilePublicProcedure
    .input(GetUserTrustInfoSchema)
    .output(UserTrustInfoOutputSchema)
    .query(async ({ ctx, input }) => {
      const user = await ctx.prisma.user.findUnique({
        where: { id: input.userId },
        select: { trustScore: true, name: true },
      })

      if (!user) return ResourceError.user.notFound()

      return {
        trustScore: user.trustScore,
        trustLevel: getTrustLevel(user.trustScore),
        userName: user.name,
      }
    }),
})
