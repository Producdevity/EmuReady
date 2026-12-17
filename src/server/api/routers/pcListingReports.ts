import {
  CreatePcFlagSchema,
  FlagCreatedSchema,
  FlagDeletedSchema,
  FlagIdSchema,
  FlagPageQuerySchema,
  FlagStatsSchema,
  FlagStatusChangedSchema,
  PcFlagSchema,
  PcModerationFlagPageSchema,
  UpdateFlagStatusSchema,
} from '@/features/reports/flag/shared/report-flag.schemas'
import { createTRPCRouter, permissionProcedure, protectedProcedure } from '@/server/api/trpc'
import { reportFlags } from '@/server/api/utils/report-flags'
import { PERMISSIONS } from '@/utils/permission-system'

export const pcListingReportsRouter = createTRPCRouter({
  stats: permissionProcedure(PERMISSIONS.VIEW_STATISTICS)
    .output(FlagStatsSchema)
    .query(({ ctx }) => reportFlags(ctx.prisma, 'pc').stats()),

  get: permissionProcedure(PERMISSIONS.VIEW_USER_BANS)
    .input(FlagPageQuerySchema)
    .output(PcModerationFlagPageSchema)
    .query(({ ctx, input }) => reportFlags(ctx.prisma, 'pc').page(input)),

  byId: permissionProcedure(PERMISSIONS.VIEW_USER_BANS)
    .input(FlagIdSchema)
    .output(PcFlagSchema)
    .query(({ ctx, input }) => reportFlags(ctx.prisma, 'pc').find(input.id)),

  create: protectedProcedure
    .input(CreatePcFlagSchema)
    .output(FlagCreatedSchema)
    .mutation(({ ctx, input }) =>
      reportFlags(ctx.prisma, 'pc').create(
        { reportId: input.pcListingId, reason: input.reason, description: input.description },
        ctx.session.user.id,
      ),
    ),

  updateStatus: permissionProcedure(PERMISSIONS.MANAGE_USER_BANS)
    .input(UpdateFlagStatusSchema)
    .output(FlagStatusChangedSchema)
    .mutation(({ ctx, input }) =>
      reportFlags(ctx.prisma, 'pc').changeStatus(input, ctx.session.user.id),
    ),

  delete: permissionProcedure(PERMISSIONS.MANAGE_USER_BANS)
    .input(FlagIdSchema)
    .output(FlagDeletedSchema)
    .mutation(({ ctx, input }) => reportFlags(ctx.prisma, 'pc').delete(input.id)),
})
