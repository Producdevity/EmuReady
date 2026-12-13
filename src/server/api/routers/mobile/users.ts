import { UserReportsProfileOutputSchema } from '@/features/users/shared/user-output.schemas'
import { GetUserReportsProfileSchema } from '@/features/users/shared/user.schemas'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'
import { createUserService } from '@/server/api/users-composition'
import { createActorFromSession } from '@/server/auth/actor'

export const mobileUsersRouter = createMobileTRPCRouter({
  byId: mobilePublicProcedure
    .input(GetUserReportsProfileSchema)
    .output(UserReportsProfileOutputSchema)
    .query(({ ctx, input }) =>
      createUserService(ctx.prisma).getReportsProfile(createActorFromSession(ctx.session), input),
    ),
})
