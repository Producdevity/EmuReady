import { ReportDailyCountsRepository } from '@/features/reports/daily-counts/server/daily-counts.repository'
import { ReportDailyCountsSchema } from '@/features/reports/daily-counts/shared/daily-counts.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { DashboardQuerySchema } from '@/schemas/activity'
import {
  accessAdminPanelProcedure,
  createTRPCRouter,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { createActivityService } from '@/server/services/activity.service'
import { roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm/client'

export const activityRouter = createTRPCRouter({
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

    const [recentUsers, recentListings, recentComments, recentReports, recentBans, platformStats] =
      await Promise.all([
        canSeeUsers
          ? service.getRecentUsers(input.usersTimeRange, 5, user.role)
          : Promise.resolve([]),
        service.getRecentListings(input.listingsTimeRange, 5, viewer),
        service.getRecentComments(input.commentsTimeRange, 5, viewer),
        canSeeReports
          ? service.getRecentReports(input.reportsTimeRange, 5, user.role)
          : Promise.resolve([]),
        canSeeBans ? service.getRecentBans(input.bansTimeRange, 5, user.role) : Promise.resolve([]),
        service.getPlatformStats(input.statsTimeRange, viewer),
      ])

    return {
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
