import {
  DeviceSystemsSchema,
  EmulatorSettingsSchema,
  GetDeviceSystemsSchema,
  GetEmulatorSettingsSchema,
  GetPcReportRatingsSchema,
  GetReportRatingsSchema,
  GetWellRatedGamesSchema,
  ReportRatingsSchema,
  WellRatedGamesSchema,
} from '@/features/reports/ratings/shared/report-ratings.schemas'
import { createTRPCRouter, publicProcedure } from '@/server/api/trpc'
import { createDeviceSystemsService } from './device-systems.service'
import { createEmulatorSettingsService } from './emulator-settings.service'
import { createReportRatingsService } from './report-ratings.service'
import { createWellRatedGamesService } from './well-rated-games.service'

export const reportRatingsRouter = createTRPCRouter({
  counts: publicProcedure
    .input(GetReportRatingsSchema)
    .output(ReportRatingsSchema)
    .query(({ ctx, input }) =>
      createReportRatingsService(ctx.prisma).counts(input, ctx.session?.user?.showNsfw === true),
    ),

  pcCounts: publicProcedure
    .input(GetPcReportRatingsSchema)
    .output(ReportRatingsSchema)
    .query(({ ctx, input }) =>
      createReportRatingsService(ctx.prisma).pcCounts(input, ctx.session?.user?.showNsfw === true),
    ),

  wellRatedGames: publicProcedure
    .input(GetWellRatedGamesSchema)
    .output(WellRatedGamesSchema)
    .query(({ ctx, input }) =>
      createWellRatedGamesService(ctx.prisma).list(input, ctx.session?.user?.showNsfw === true),
    ),

  deviceSystems: publicProcedure
    .input(GetDeviceSystemsSchema)
    .output(DeviceSystemsSchema)
    .query(({ ctx, input }) =>
      createDeviceSystemsService(ctx.prisma).list(
        input.deviceId,
        ctx.session?.user?.showNsfw === true,
      ),
    ),

  emulatorSettings: publicProcedure
    .input(GetEmulatorSettingsSchema)
    .output(EmulatorSettingsSchema)
    .query(({ ctx, input }) =>
      createEmulatorSettingsService(ctx.prisma).mostUsed(
        input.emulatorId,
        ctx.session?.user?.showNsfw === true,
      ),
    ),
})
