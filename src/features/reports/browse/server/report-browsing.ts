import { ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import { type ReportListService } from '@/features/reports/server/report-list.service'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { BrowseGamesRepository } from './browse-games.repository'
import { BrowseGamesService } from './browse-games.service'
import { FilterCountsService } from './filter-counts.service'
import { FilterOptionsRepository } from './filter-options.repository'
import { FilterOptionsService } from './filter-options.service'
import { ReportBrowseService } from './report-browse.service'
import { ReportScopesService } from './report-scopes.service'
import { ReportSettingsRepository } from './report-settings.repository'
import { ReportSettingsService } from './report-settings.service'

export function createReportBrowsing(prisma: PrismaRepositoryClient, lists: ReportListService) {
  const catalog = new FilterOptionsRepository(prisma)
  const answers = new ReportSettingsRepository(prisma)
  const counts = new ReportCountsRepository(prisma)
  const gameRecords = new BrowseGamesRepository(prisma)
  const scopes = new ReportScopesService(lists, catalog, answers)
  const settings = new ReportSettingsService(answers, scopes, counts)
  const options = new FilterOptionsService(catalog, gameRecords, scopes, counts, settings)

  return {
    reports: new ReportBrowseService(lists, scopes, counts, answers),
    games: new BrowseGamesService(gameRecords, scopes, counts),
    options,
    filterCounts: new FilterCountsService(options),
    settings,
  }
}

export type ReportBrowsing = ReturnType<typeof createReportBrowsing>
