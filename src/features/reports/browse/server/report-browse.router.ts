import { BrowseReportsSchema } from '@/features/reports/browse/shared/browse-reports.schemas'
import {
  BrowseGamesInputSchema,
  BrowseGamesSchema,
  BrowseReportsInputSchema,
  FilterChangesSchema,
  FilterOptionsSchema,
  GetFilterChangesSchema,
  GetFilterOptionsSchema,
  GetOptionTotalsSchema,
  GetReportSummarySchema,
  GetSelectedOptionsSchema,
  GetSettingFieldsSchema,
  GetSettingValuesSchema,
  OptionTotalsSchema,
  ReportSummarySchema,
  SelectedOptionsSchema,
  SettingFieldsSchema,
  SettingValuesSchema,
} from '@/features/reports/browse/shared/report-browse.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { createTRPCRouter, publicProcedure } from '@/server/api/trpc'
import { type PrismaClient } from '@orm/client'
import { type ReportBrowsing } from './report-browsing'

export function createReportBrowseRouter(browsing: (prisma: PrismaClient) => ReportBrowsing) {
  return createTRPCRouter({
    summary: publicProcedure
      .input(GetReportSummarySchema)
      .output(ReportSummarySchema)
      .query(({ ctx, input }) =>
        browsing(ctx.prisma).reports.summary(input, reportViewer(ctx.session)),
      ),

    reports: publicProcedure
      .input(BrowseReportsInputSchema)
      .output(BrowseReportsSchema)
      .query(({ ctx, input }) =>
        browsing(ctx.prisma).reports.page(input, reportViewer(ctx.session)),
      ),

    games: publicProcedure
      .input(BrowseGamesInputSchema)
      .output(BrowseGamesSchema)
      .query(({ ctx, input }) => browsing(ctx.prisma).games.page(input, reportViewer(ctx.session))),

    filterChanges: publicProcedure
      .input(GetFilterChangesSchema)
      .output(FilterChangesSchema)
      .query(({ ctx, input }) =>
        browsing(ctx.prisma).reports.filterChanges(input, reportViewer(ctx.session)),
      ),

    options: publicProcedure
      .input(GetFilterOptionsSchema)
      .output(FilterOptionsSchema)
      .query(({ ctx, input }) =>
        browsing(ctx.prisma).options.options(input, reportViewer(ctx.session)),
      ),

    optionTotals: publicProcedure
      .input(GetOptionTotalsSchema)
      .output(OptionTotalsSchema)
      .query(({ ctx, input }) =>
        browsing(ctx.prisma).options.totals(input, reportViewer(ctx.session)),
      ),

    selected: publicProcedure
      .input(GetSelectedOptionsSchema)
      .output(SelectedOptionsSchema)
      .query(({ ctx, input }) => browsing(ctx.prisma).options.selected(input.filters)),

    settingFields: publicProcedure
      .input(GetSettingFieldsSchema)
      .output(SettingFieldsSchema)
      .query(({ ctx, input }) => browsing(ctx.prisma).settings.fields(input)),

    settingValues: publicProcedure
      .input(GetSettingValuesSchema)
      .output(SettingValuesSchema)
      .query(({ ctx, input }) =>
        browsing(ctx.prisma).settings.values(input, reportViewer(ctx.session)),
      ),
  })
}
