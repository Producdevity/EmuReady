import { createUserFlagService } from '@/features/users/flag/server/user-flag.service'
import {
  CreateUserFlagSchema,
  UserFlagCreatedSchema,
} from '@/features/users/flag/shared/user-flag.schemas'
import { UserReportsProfileOutputSchema } from '@/features/users/shared/user-output.schemas'
import { GetUserReportsProfileSchema } from '@/features/users/shared/user.schemas'
import {
  createMobileTRPCRouter,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from '@/server/api/mobileContext'
import { createUserService } from '@/server/api/users-composition'
import { createActorFromSession } from '@/server/auth/actor'

export const mobileUsersRouter = createMobileTRPCRouter({
  byId: mobilePublicProcedure
    .input(GetUserReportsProfileSchema)
    .output(UserReportsProfileOutputSchema)
    .query(({ ctx, input }) =>
      createUserService(ctx.prisma).getReportsProfile(createActorFromSession(ctx.session), input),
    ),

  /** Flag a user for moderator review. Other requires a description. */
  flag: mobileProtectedProcedure
    .input(CreateUserFlagSchema)
    .output(UserFlagCreatedSchema)
    .mutation(({ ctx, input }) =>
      createUserFlagService(ctx.prisma).create(input, ctx.session.user),
    ),
})
