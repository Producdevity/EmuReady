import { ReportDailyCountsRepository } from '@/features/reports/daily-counts/server/daily-counts.repository'
import { ReportDailyCountsSchema } from '@/features/reports/daily-counts/shared/daily-counts.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { ActivityQuerySchema, DashboardQuerySchema } from '@/schemas/activity'
import {
  accessAdminPanelProcedure,
  createTRPCRouter,
  moderatorProcedure,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { getServiceStatus } from '@/server/init'
import { createActivityService } from '@/server/services/activity.service'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm/client'

export const activityRouter = createTRPCRouter({
  recentUsers: moderatorProcedure.input(ActivityQuerySchema).query(async ({ ctx, input }) => {
    const service = createActivityService(ctx.prisma)
    return service.getRecentUsers(input.timeRange, input.limit, ctx.session.user.role)
  }),

  recentListings: accessAdminPanelProcedure
    .input(ActivityQuerySchema)
    .query(async ({ ctx, input }) => {
      const service = createActivityService(ctx.prisma)
      return service.getRecentListings(input.timeRange, input.limit, reportViewer(ctx.session))
    }),

  recentComments: accessAdminPanelProcedure
    .input(ActivityQuerySchema)
    .query(async ({ ctx, input }) => {
      const service = createActivityService(ctx.prisma)
      return service.getRecentComments(input.timeRange, input.limit, reportViewer(ctx.session))
    }),

  recentReports: moderatorProcedure.input(ActivityQuerySchema).query(async ({ ctx, input }) => {
    const service = createActivityService(ctx.prisma)
    return service.getRecentReports(input.timeRange, input.limit, ctx.session.user.role)
  }),

  serviceStatus: moderatorProcedure.query(async () => {
    return getServiceStatus()
  }),

  recentBans: moderatorProcedure.input(ActivityQuerySchema).query(async ({ ctx, input }) => {
    const service = createActivityService(ctx.prisma)
    return service.getRecentBans(input.timeRange, input.limit, ctx.session.user.role)
  }),

  criticalActions: accessAdminPanelProcedure.query(async ({ ctx }) => {
    const service = createActivityService(ctx.prisma)
    return service.getCriticalActions(reportViewer(ctx.session))
  }),

  platformStats: accessAdminPanelProcedure
    .input(ActivityQuerySchema.pick({ timeRange: true }))
    .query(async ({ ctx, input }) => {
      const service = createActivityService(ctx.prisma)
      return service.getPlatformStats(input.timeRange)
    }),

  reportsPerDay: viewStatisticsProcedure
    .output(ReportDailyCountsSchema)
    .query(({ ctx }) => new ReportDailyCountsRepository(ctx.prisma).lastDays(new Date())),

  dashboard: accessAdminPanelProcedure.input(DashboardQuerySchema).query(async ({ ctx, input }) => {
    const service = createActivityService(ctx.prisma)
    const { user } = ctx.session
    const viewer = reportViewer(ctx.session)

    const canSeeUsers = roleIncludesRole(user.role, Role.MODERATOR)
    const canSeeReports = roleIncludesRole(user.role, Role.MODERATOR)
    const canSeeBans = roleIncludesRole(user.role, Role.MODERATOR)

    const [
      criticalActions,
      recentUsers,
      recentListings,
      recentComments,
      recentReports,
      recentBans,
      platformStats,
    ] = await Promise.all([
      service.getCriticalActions(viewer),
      canSeeUsers
        ? service.getRecentUsers(input.usersTimeRange, 5, user.role)
        : Promise.resolve([]),
      service.getRecentListings(input.listingsTimeRange, 5, viewer),
      service.getRecentComments(input.commentsTimeRange, 5, viewer),
      canSeeReports
        ? service.getRecentReports(input.reportsTimeRange, 5, user.role)
        : Promise.resolve([]),
      canSeeBans ? service.getRecentBans(input.bansTimeRange, 5, user.role) : Promise.resolve([]),
      service.getPlatformStats(input.statsTimeRange),
    ])

    return {
      criticalActions,
      recentUsers,
      recentListings,
      recentComments,
      recentReports,
      recentBans,
      platformStats,
      permissions: {
        canSeeUsers,
        canSeeReports,
        canSeeBans,
      },
    }
  }),
})
