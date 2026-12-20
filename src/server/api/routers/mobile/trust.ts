import { createUserSummaryService } from '@/features/users/server/user-summary.service'
import {
  GetUserTrustInfoSchema,
  MyTrustInfoOutputSchema,
  UserTrustInfoOutputSchema,
} from '@/schemas/trust'
import {
  createMobileTRPCRouter,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from '@/server/api/mobileContext'

export const mobileTrustRouter = createMobileTRPCRouter({
  myInfo: mobileProtectedProcedure
    .output(MyTrustInfoOutputSchema)
    .query(({ ctx }) => createUserSummaryService(ctx.prisma).trust(ctx.session.user.id)),

  userInfo: mobilePublicProcedure
    .input(GetUserTrustInfoSchema)
    .output(UserTrustInfoOutputSchema)
    .query(({ ctx, input }) => createUserSummaryService(ctx.prisma).trustWithName(input.userId)),
})
