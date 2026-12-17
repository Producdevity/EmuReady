import { GameModerationRepository } from '@/features/games/moderation/server/game-moderation.repository'
import { GameModerationService } from '@/features/games/moderation/server/game-moderation.service'
import { ReportApprovalRepository } from '@/features/reports/approval/server/report-approval.repository'
import { ReportApprovalService } from '@/features/reports/approval/server/report-approval.service'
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
import { ResourceError, AppError } from '@/lib/errors'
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
import { reportFlags } from '@/server/api/utils/report-flags'
import { createActorFromSession } from '@/server/auth/actor'
import { recordUserBanned } from '@/server/notifications/events/user-events'
import { GamesRepository } from '@/server/repositories/games.repository'
import { logAudit } from '@/server/services/audit.service'
import { paginate } from '@/server/utils/pagination'
import { buildSearchFilter } from '@/server/utils/query-builders'
import { canBanUser } from '@/utils/permission-system'
import { ApprovalStatus, type Prisma, AuditAction, AuditEntityType } from '@orm/client'

export const mobileAdminRouter = createMobileTRPCRouter({
  getStats: mobileViewStatisticsProcedure
    .input(MobileAdminGetStatsSchema)
    .output(MobileAdminStatsSchema)
    .query(async ({ ctx }) => {
      const [listings, games, reports, users] = await Promise.all([
        cachedReportStats(new ReportReviewRepository(ctx.prisma), 'handheld'),
        new GamesRepository(ctx.prisma).stats(),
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
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).changeStatus({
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
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).changeStatus({
        reportId: input.listingId,
        reportType: 'handheld',
        newStatus: ApprovalStatus.REJECTED,
        intent: 'permission-review',
        actor: ctx.session.user,
        notes: input.notes,
      }),
    ),

  /**
   * Get pending games for approval
   */
  getPendingGames: mobileApproveGamesProcedure
    .input(MobileAdminGetPendingGamesSchema)
    .query(async ({ ctx, input }) => {
      const { search, page = 1, limit = 20 } = input ?? {}
      const skip = (page - 1) * limit

      const where: Prisma.GameWhereInput = { status: ApprovalStatus.PENDING }

      const searchConditions = buildSearchFilter(search, ['title', 'system.name'])
      if (searchConditions) where.OR = searchConditions

      const [total, games] = await Promise.all([
        ctx.prisma.game.count({ where }),
        ctx.prisma.game.findMany({
          where,
          select: {
            id: true,
            title: true,
            imageUrl: true,
            isErotic: true,
            status: true,
            submittedAt: true,
            system: { select: { id: true, name: true } },
            submitter: { select: { id: true, name: true, email: true } },
          },
          orderBy: { submittedAt: 'desc' },
          skip,
          take: limit,
        }),
      ])

      return {
        games,
        pagination: paginate({ total, page, limit }),
      }
    }),

  /**
   * Approve a game
   */
  approveGame: mobileApproveGamesProcedure
    .input(MobileAdminApproveGameSchema)
    .mutation(({ ctx, input }) =>
      new GameModerationService(new GameModerationRepository(ctx.prisma)).review(
        createActorFromSession(ctx.session),
        { id: input.gameId, status: ApprovalStatus.APPROVED },
      ),
    ),

  /**
   * Reject a game
   */
  rejectGame: mobileApproveGamesProcedure
    .input(MobileAdminRejectGameSchema)
    .mutation(({ ctx, input }) =>
      new GameModerationService(new GameModerationRepository(ctx.prisma)).review(
        createActorFromSession(ctx.session),
        { id: input.gameId, status: ApprovalStatus.REJECTED, notes: input.notes },
      ),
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

  /**
   * Get user bans
   */
  getUserBans: mobileManageUsersProcedure
    .input(MobileAdminGetUserBansSchema)
    .query(async ({ ctx, input }) => {
      const { isActive, page = 1, limit = 20 } = input ?? {}
      const skip = (page - 1) * limit

      const where: Prisma.UserBanWhereInput = {
        ...(isActive !== undefined && { isActive }),
      }

      const [total, bans] = await Promise.all([
        ctx.prisma.userBan.count({ where }),
        ctx.prisma.userBan.findMany({
          where,
          include: {
            user: { select: { id: true, name: true, email: true } },
            bannedBy: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
      ])

      return {
        bans,
        pagination: paginate({ total: total, page, limit: limit }),
      }
    }),

  /**
   * Create a user ban
   */
  createUserBan: mobileManageUsersProcedure
    .input(MobileAdminCreateUserBanSchema)
    .mutation(async ({ ctx, input }) => {
      const { userId, reason, expiresAt } = input
      const adminUserId = ctx.session.user.id

      // Check if user exists
      const user = await ctx.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
      })

      if (!user) return ResourceError.user.notFound()

      // Check for existing active ban
      const existingBan = await ctx.prisma.userBan.findFirst({
        where: {
          userId,
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      })

      if (existingBan) return ResourceError.userBan.alreadyBanned()

      // Role hierarchy check
      const target = await ctx.prisma.user.findUnique({
        where: { id: userId },
        select: { role: true },
      })
      if (!target) return ResourceError.user.notFound()
      if (!canBanUser(ctx.session.user.role, target.role)) {
        return ResourceError.userBan.cannotBanHigherRole()
      }

      // expiresAt must be in the future if present
      if (expiresAt && new Date(expiresAt) <= new Date()) {
        return AppError.badRequest('Expiration date must be in the future')
      }

      const created = await ctx.prisma.$transaction(async (tx) => {
        const ban = await tx.userBan.create({
          data: {
            userId,
            reason,
            bannedById: adminUserId,
            expiresAt: expiresAt ? new Date(expiresAt) : null,
            isActive: true,
          },
          include: {
            user: { select: { id: true, name: true, email: true } },
            bannedBy: { select: { id: true, name: true } },
          },
        })
        await recordUserBanned(tx, { userId, actorId: adminUserId, expiresAt: ban.expiresAt })
        return ban
      })
      void logAudit(ctx.prisma, {
        actorId: adminUserId,
        action: AuditAction.BAN,
        entityType: AuditEntityType.USER_BAN,
        entityId: created.id,
        targetUserId: userId,
        metadata: { reason, expiresAt },
        headers: ctx.headers,
      })
      return created
    }),

  /**
   * Update a user ban
   */
  updateUserBan: mobileManageUsersProcedure
    .input(MobileAdminUpdateUserBanSchema)
    .mutation(async ({ ctx, input }) => {
      const { banId, isActive, expiresAt } = input

      const ban = await ctx.prisma.userBan.findUnique({
        where: { id: banId },
        include: { user: { select: { role: true } } },
      })

      if (!ban) return ResourceError.userBan.notFound()

      // Hierarchy check
      if (!canBanUser(ctx.session.user.role, ban.user.role)) {
        return ResourceError.userBan.insufficientPermissions()
      }

      // Disallow status change via update
      if (typeof isActive !== 'undefined') {
        return AppError.operationNotAllowed('Use lift endpoint to change ban status')
      }

      if (expiresAt && new Date(expiresAt) <= new Date()) {
        return AppError.badRequest('Expiration date must be in the future')
      }

      const updated = await ctx.prisma.userBan.update({
        where: { id: banId },
        data: {
          expiresAt: expiresAt ? new Date(expiresAt) : undefined,
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
          bannedBy: { select: { id: true, name: true } },
        },
      })
      void logAudit(ctx.prisma, {
        actorId: ctx.session.user.id,
        action: AuditAction.UPDATE,
        entityType: AuditEntityType.USER_BAN,
        entityId: banId,
        targetUserId: updated.user.id,
        metadata: { fieldsUpdated: ['expiresAt'] },
        headers: ctx.headers,
      })
      return updated
    }),
})
