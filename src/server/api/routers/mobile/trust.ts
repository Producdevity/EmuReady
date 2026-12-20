import { createUserSummaryService } from '@/features/users/server/user-summary.service'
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
  myInfo: mobileProtectedProcedure.query(({ ctx }) =>
    createUserSummaryService(ctx.prisma).trust(ctx.session.user.id),
  ),

  /**
   * Get trust info for a specific user (public)
   */
  userInfo: mobilePublicProcedure
    .input(GetUserTrustInfoSchema)
    .output(UserTrustInfoOutputSchema)
    .query(({ ctx, input }) => createUserSummaryService(ctx.prisma).trustWithName(input.userId)),
})
