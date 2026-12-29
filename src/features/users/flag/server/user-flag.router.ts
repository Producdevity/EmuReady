import {
  CreateUserFlagSchema,
  OpenUserFlagCountSchema,
  UpdateUserFlagSchema,
  UserFlagCreatedSchema,
  UserFlagPageSchema,
  UserFlagQuerySchema,
  UserFlagStatusSchema,
} from '@/features/users/flag/shared/user-flag.schemas'
import {
  createTRPCRouter,
  manageUserBansProcedure,
  protectedProcedure,
  viewStatisticsProcedure,
  viewUserBansProcedure,
} from '@/server/api/trpc'
import { UserFlagRepository } from './user-flag.repository'
import { createUserFlagService } from './user-flag.service'

export const userFlagsRouter = createTRPCRouter({
  create: protectedProcedure
    .input(CreateUserFlagSchema)
    .output(UserFlagCreatedSchema)
    .mutation(({ ctx, input }) =>
      createUserFlagService(ctx.prisma).create(input, ctx.session.user),
    ),
  get: viewUserBansProcedure
    .input(UserFlagQuerySchema)
    .output(UserFlagPageSchema)
    .query(({ ctx, input }) => createUserFlagService(ctx.prisma).page(input)),
  updateStatus: manageUserBansProcedure
    .input(UpdateUserFlagSchema)
    .output(UserFlagStatusSchema)
    .mutation(({ ctx, input }) =>
      createUserFlagService(ctx.prisma).changeStatus(input, ctx.session.user.id),
    ),
  countOpen: viewStatisticsProcedure
    .output(OpenUserFlagCountSchema)
    .query(({ ctx }) => new UserFlagRepository(ctx.prisma).countOpen()),
})
