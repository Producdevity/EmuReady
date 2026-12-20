import { createGameCatalogService } from '@/features/games/catalog/server/game-catalog.service'
import { createGameModerationService } from '@/features/games/moderation/server/game-moderation.service'
import { createReportApprovalService } from '@/features/reports/approval/server/report-approval.service'
import { ReportReviewRepository } from '@/features/reports/approval/server/report-review.repository'
import { createReportReviewService } from '@/features/reports/approval/server/report-review.service'
import { cachedReportStats } from '@/features/reports/approval/server/report-stats'
import { ReportApprovalResultSchema } from '@/features/reports/approval/shared/report-approval.schemas'
import { PendingHandheldReportsPageSchema } from '@/features/reports/approval/shared/report-review.schemas'
import {
  FlagStatusChangedSchema,
  HandheldFlagPageSchema,
} from '@/features/reports/flag/shared/report-flag.schemas'
import { UserRepository } from '@/features/users/server/user.repository'
import {
  MobileAdminApproveGameSchema,
  MobileAdminApproveListingSchema,
  MobileAdminCreateUserBanSchema,
  MobileAdminGetPendingGamesSchema,
  MobileAdminGetPendingListingsSchema,
  MobileAdminGetReportsSchema,
  MobileAdminGetStatsSchema,
  MobileAdminGetUserBansSchema,
  MobileAdminRejectGameSchema,
  MobileAdminRejectListingSchema,
  MobileAdminStatsSchema,
  MobileAdminUpdateReportStatusSchema,
  MobileAdminUpdateUserBanSchema,
} from '@/schemas/mobile'
import { REVIEW_RISK_FILTERS } from '@/schemas/submissionRisk'
import {
  createMobileTRPCRouter,
  mobileAdminProcedure,
  mobileApproveGamesProcedure,
  mobileApproveListingsProcedure,
  mobileManageUsersProcedure,
  mobileViewStatisticsProcedure,
} from '@/server/api/mobileContext'
import { reportFlags } from '@/server/api/reports-composition'
import { createActorFromSession } from '@/server/auth/actor'
import { createMobileUserBanService } from '@/server/services/mobile-user-ban.service'
import { ApprovalStatus } from '@orm/client'

export const mobileAdminRouter = createMobileTRPCRouter({
  getStats: mobileViewStatisticsProcedure
    .input(MobileAdminGetStatsSchema)
    .output(MobileAdminStatsSchema)
    .query(async ({ ctx }) => {
      const [listings, games, reports, users] = await Promise.all([
        cachedReportStats(new ReportReviewRepository(ctx.prisma), 'handheld'),
        createGameCatalogService(ctx.prisma).stats(),
        reportFlags(ctx.prisma, 'handheld').stats(),
        new UserRepository(ctx.prisma).statistics(),
      ])
      return {
        listings,
        games,
        reports,
        users: {
          total: users.total,
          active: users.total - users.bannedUsers,
          banned: users.bannedUsers,
        },
      }
    }),

  getPendingListings: mobileApproveListingsProcedure
    .input(MobileAdminGetPendingListingsSchema)
    .output(PendingHandheldReportsPageSchema)
    .query(({ ctx, input }) =>
      createReportReviewService(ctx.prisma).pendingHandheld(
        input && {
          search: input.search,
          page: input.page,
          limit: input.limit,
          riskFilter: REVIEW_RISK_FILTERS.ALL,
        },
        ctx.session.user,
      ),
    ),

  approveListing: mobileApproveListingsProcedure
    .input(MobileAdminApproveListingSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      createReportApprovalService(ctx.prisma).changeStatus({
        reportId: input.listingId,
        reportType: 'handheld',
        newStatus: ApprovalStatus.APPROVED,
        intent: 'permission-review',
        actor: ctx.session.user,
      }),
    ),

  rejectListing: mobileApproveListingsProcedure
    .input(MobileAdminRejectListingSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      createReportApprovalService(ctx.prisma).changeStatus({
        reportId: input.listingId,
        reportType: 'handheld',
        newStatus: ApprovalStatus.REJECTED,
        intent: 'permission-review',
        actor: ctx.session.user,
        notes: input.notes,
      }),
    ),

  getPendingGames: mobileApproveGamesProcedure
    .input(MobileAdminGetPendingGamesSchema)
    .query(({ ctx, input }) => createGameModerationService(ctx.prisma).reviewQueue(input)),

  /**
   * Approve a game
   */
  approveGame: mobileApproveGamesProcedure
    .input(MobileAdminApproveGameSchema)
    .mutation(({ ctx, input }) =>
      createGameModerationService(ctx.prisma).review(createActorFromSession(ctx.session), {
        id: input.gameId,
        status: ApprovalStatus.APPROVED,
      }),
    ),

  /**
   * Reject a game
   */
  rejectGame: mobileApproveGamesProcedure
    .input(MobileAdminRejectGameSchema)
    .mutation(({ ctx, input }) =>
      createGameModerationService(ctx.prisma).review(createActorFromSession(ctx.session), {
        id: input.gameId,
        status: ApprovalStatus.REJECTED,
        notes: input.notes,
      }),
    ),

  getReports: mobileAdminProcedure
    .input(MobileAdminGetReportsSchema)
    .output(HandheldFlagPageSchema)
    .query(({ ctx, input }) =>
      reportFlags(ctx.prisma, 'handheld').pageWithoutReporterEmail({
        status: input?.status,
        page: input?.page ?? 1,
        limit: input?.limit ?? 20,
      }),
    ),

  updateReportStatus: mobileAdminProcedure
    .input(MobileAdminUpdateReportStatusSchema)
    .output(FlagStatusChangedSchema)
    .mutation(({ ctx, input }) =>
      reportFlags(ctx.prisma, 'handheld').changeStatus(
        { id: input.reportId, status: input.status, reviewNotes: input.notes },
        ctx.session.user.id,
      ),
    ),

  getUserBans: mobileManageUsersProcedure
    .input(MobileAdminGetUserBansSchema)
    .query(({ ctx, input }) => createMobileUserBanService(ctx.prisma).page(input)),

  createUserBan: mobileManageUsersProcedure
    .input(MobileAdminCreateUserBanSchema)
    .mutation(({ ctx, input }) =>
      createMobileUserBanService(ctx.prisma).create(ctx.session.user, input, ctx.headers),
    ),

  updateUserBan: mobileManageUsersProcedure
    .input(MobileAdminUpdateUserBanSchema)
    .mutation(({ ctx, input }) =>
      createMobileUserBanService(ctx.prisma).updateExpiry(ctx.session.user, input, ctx.headers),
    ),
})
