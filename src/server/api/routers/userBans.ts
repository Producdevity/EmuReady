import {
  CheckUserBanStatusSchema,
  CreateUserBanSchema,
  DeleteUserBanSchema,
  GetUserBanByIdSchema,
  GetUserBanReportsSchema,
  GetUserBansSchema,
  LiftUserBanSchema,
  UpdateUserBanSchema,
} from '@/schemas/userBan'
import {
  createTRPCRouter,
  manageUserBansProcedure,
  viewStatisticsProcedure,
  viewUserBansProcedure,
} from '@/server/api/trpc'
import { assertBanActionRole } from '@/server/policies/user-ban.policy'
import { createUserBanService } from '@/server/services/user-ban.service'

export const userBansRouter = createTRPCRouter({
  stats: viewStatisticsProcedure.query(({ ctx }) => createUserBanService(ctx.prisma).stats()),

  get: viewUserBansProcedure
    .input(GetUserBansSchema)
    .query(({ ctx, input }) => createUserBanService(ctx.prisma).list(input)),

  getById: viewUserBansProcedure
    .input(GetUserBanByIdSchema)
    .query(({ ctx, input }) => createUserBanService(ctx.prisma).byId(input.id)),

  checkUserBanStatus: viewUserBansProcedure
    .input(CheckUserBanStatusSchema)
    .query(({ ctx, input }) => createUserBanService(ctx.prisma).status(input.userId)),

  getUserReports: viewUserBansProcedure
    .input(GetUserBanReportsSchema)
    .query(({ ctx, input }) => createUserBanService(ctx.prisma).authorReports(input.userId)),

  create: manageUserBansProcedure.input(CreateUserBanSchema).mutation(({ ctx, input }) => {
    assertBanActionRole(ctx.session.user.role, 'create')
    return createUserBanService(ctx.prisma).create(input, {
      actor: ctx.session.user,
      headers: ctx.headers,
    })
  }),

  update: manageUserBansProcedure.input(UpdateUserBanSchema).mutation(({ ctx, input }) => {
    assertBanActionRole(ctx.session.user.role, 'update')
    return createUserBanService(ctx.prisma).update(input, {
      actor: ctx.session.user,
      headers: ctx.headers,
    })
  }),

  lift: manageUserBansProcedure.input(LiftUserBanSchema).mutation(({ ctx, input }) => {
    assertBanActionRole(ctx.session.user.role, 'lift')
    return createUserBanService(ctx.prisma).lift(input, {
      actor: ctx.session.user,
      headers: ctx.headers,
    })
  }),

  delete: manageUserBansProcedure.input(DeleteUserBanSchema).mutation(({ ctx, input }) => {
    assertBanActionRole(ctx.session.user.role, 'archive')
    return createUserBanService(ctx.prisma).archive(input.id, {
      actor: ctx.session.user,
      headers: ctx.headers,
    })
  }),
})
