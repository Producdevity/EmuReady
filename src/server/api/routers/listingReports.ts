import {
  AuthorFlagCheckSchema,
  AuthorFlagsPageSchema,
  AuthorFlagsQuerySchema,
  AuthorFlagStatsSchema,
  FlaggedAuthorSchema,
  FlagIdSchema,
  FlagPageQuerySchema,
  HandheldFlagSchema,
  HandheldModerationFlagPageSchema,
} from '@/features/reports/flag/shared/report-flag.schemas'
import { flaggedAuthors, reportFlags } from '@/server/api/reports-composition'
import { createTRPCRouter, permissionProcedure, publicProcedure } from '@/server/api/trpc'
import { PERMISSIONS } from '@/utils/permission-system'
import { reportFlagProcedures } from './reports/flag-procedures'

export const listingReportsRouter = createTRPCRouter({
  ...reportFlagProcedures('handheld'),

  get: permissionProcedure(PERMISSIONS.VIEW_USER_BANS)
    .input(FlagPageQuerySchema)
    .output(HandheldModerationFlagPageSchema)
    .query(({ ctx, input }) => reportFlags(ctx.prisma, 'handheld').page(input)),

  byId: permissionProcedure(PERMISSIONS.VIEW_USER_BANS)
    .input(FlagIdSchema)
    .output(HandheldFlagSchema)
    .query(({ ctx, input }) => reportFlags(ctx.prisma, 'handheld').find(input.id)),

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
