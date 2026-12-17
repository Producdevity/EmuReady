import {
  AuthorFlagCheckSchema,
  AuthorFlagsPageSchema,
  AuthorFlagsQuerySchema,
  AuthorFlagStatsSchema,
  CreateHandheldFlagSchema,
  FlagCreatedSchema,
  FlagDeletedSchema,
  FlaggedAuthorSchema,
  FlagIdSchema,
  FlagPageQuerySchema,
  FlagStatsSchema,
  FlagStatusChangedSchema,
  HandheldFlagSchema,
  HandheldModerationFlagPageSchema,
  UpdateFlagStatusSchema,
} from '@/features/reports/flag/shared/report-flag.schemas'
import {
  createTRPCRouter,
  permissionProcedure,
  protectedProcedure,
  publicProcedure,
} from '@/server/api/trpc'
import { flaggedAuthors, reportFlags } from '@/server/api/utils/report-flags'
import { PERMISSIONS } from '@/utils/permission-system'

export const listingReportsRouter = createTRPCRouter({
  stats: permissionProcedure(PERMISSIONS.VIEW_STATISTICS)
    .output(FlagStatsSchema)
    .query(({ ctx }) => reportFlags(ctx.prisma, 'handheld').stats()),

  get: permissionProcedure(PERMISSIONS.VIEW_USER_BANS)
    .input(FlagPageQuerySchema)
    .output(HandheldModerationFlagPageSchema)
    .query(({ ctx, input }) => reportFlags(ctx.prisma, 'handheld').page(input)),

  byId: permissionProcedure(PERMISSIONS.VIEW_USER_BANS)
    .input(FlagIdSchema)
    .output(HandheldFlagSchema)
    .query(({ ctx, input }) => reportFlags(ctx.prisma, 'handheld').find(input.id)),

  create: protectedProcedure
    .input(CreateHandheldFlagSchema)
    .output(FlagCreatedSchema)
    .mutation(({ ctx, input }) =>
      reportFlags(ctx.prisma, 'handheld').create(
        { reportId: input.listingId, reason: input.reason, description: input.description },
        ctx.session.user.id,
      ),
    ),

  updateStatus: permissionProcedure(PERMISSIONS.MANAGE_USER_BANS)
    .input(UpdateFlagStatusSchema)
    .output(FlagStatusChangedSchema)
    .mutation(({ ctx, input }) =>
      reportFlags(ctx.prisma, 'handheld').changeStatus(input, ctx.session.user.id),
    ),

  delete: permissionProcedure(PERMISSIONS.MANAGE_USER_BANS)
    .input(FlagIdSchema)
    .output(FlagDeletedSchema)
    .mutation(({ ctx, input }) => reportFlags(ctx.prisma, 'handheld').delete(input.id)),

  getUserReportStats: permissionProcedure(PERMISSIONS.VIEW_USER_BANS)
    .input(FlaggedAuthorSchema)
    .output(AuthorFlagStatsSchema)
    .query(({ ctx, input }) => flaggedAuthors(ctx.prisma).stats(input.userId)),

  getUserReports: permissionProcedure(PERMISSIONS.VIEW_USER_BANS)
    .input(AuthorFlagsQuerySchema)
    .output(AuthorFlagsPageSchema)
    .query(({ ctx, input }) => flaggedAuthors(ctx.prisma).flags(input)),

  checkUserHasReports: publicProcedure
    .input(FlaggedAuthorSchema)
    .output(AuthorFlagCheckSchema)
    .query(({ ctx, input }) => flaggedAuthors(ctx.prisma).check(input.userId)),
})
