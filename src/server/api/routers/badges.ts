import { createBadgeService } from '@/features/badges/server/badge.service'
import {
  AssignBadgeToUserSchema,
  BulkAssignBadgesSchema,
  BulkRemoveBadgesSchema,
  CreateBadgeSchema,
  DeleteBadgeSchema,
  GetBadgeSchema,
  GetBadgesSchema,
  GetUserBadgesSchema,
  RemoveBadgeFromUserSchema,
  UpdateBadgeSchema,
} from '@/schemas/badge'
import {
  createTRPCRouter,
  protectedProcedure,
  viewStatisticsProcedure,
  permissionProcedure,
} from '@/server/api/trpc'
import { PERMISSIONS } from '@/utils/permission-system'

const manageBadgesProcedure = permissionProcedure(PERMISSIONS.MANAGE_BADGES)

export const badgesRouter = createTRPCRouter({
  get: manageBadgesProcedure
    .input(GetBadgesSchema)
    .query(({ ctx, input }) => createBadgeService(ctx.prisma).list(input)),

  byId: manageBadgesProcedure
    .input(GetBadgeSchema)
    .query(({ ctx, input }) => createBadgeService(ctx.prisma).byId(input.id)),

  create: manageBadgesProcedure
    .input(CreateBadgeSchema)
    .mutation(({ ctx, input }) =>
      createBadgeService(ctx.prisma).create(ctx.session.user.id, input),
    ),

  update: manageBadgesProcedure
    .input(UpdateBadgeSchema)
    .mutation(({ ctx, input }) => createBadgeService(ctx.prisma).update(input)),

  delete: manageBadgesProcedure
    .input(DeleteBadgeSchema)
    .mutation(({ ctx, input }) => createBadgeService(ctx.prisma).delete(input.id)),

  stats: viewStatisticsProcedure.query(({ ctx }) => createBadgeService(ctx.prisma).stats()),

  assignToUser: manageBadgesProcedure
    .input(AssignBadgeToUserSchema)
    .mutation(({ ctx, input }) =>
      createBadgeService(ctx.prisma).assignToUser(ctx.session.user.id, input),
    ),

  removeFromUser: manageBadgesProcedure
    .input(RemoveBadgeFromUserSchema)
    .mutation(({ ctx, input }) => createBadgeService(ctx.prisma).removeFromUser(input)),

  getUserBadges: protectedProcedure
    .input(GetUserBadgesSchema)
    .query(({ ctx, input }) =>
      createBadgeService(ctx.prisma).listForUser(ctx.session.user, input.userId),
    ),

  bulkAssign: manageBadgesProcedure
    .input(BulkAssignBadgesSchema)
    .mutation(({ ctx, input }) =>
      createBadgeService(ctx.prisma).bulkAssign(ctx.session.user.id, input),
    ),

  bulkRemove: manageBadgesProcedure
    .input(BulkRemoveBadgesSchema)
    .mutation(({ ctx, input }) => createBadgeService(ctx.prisma).bulkRemove(input)),
})
