import { type z } from 'zod'
import { type BrowseReportsSchema } from '@/features/reports/browse/shared/browse-reports.schemas'
import {
  applyFilterChange,
  possibleFilterChanges,
} from '@/features/reports/browse/shared/filter-edits'
import {
  type BrowseReportsInputSchema,
  type FilterChange,
  type GetFilterChangesSchema,
  type GetReportSummarySchema,
  type ReportSort,
  type ReportSummarySchema,
} from '@/features/reports/browse/shared/report-browse.schemas'
import {
  type ReportFilters,
  ReportFiltersSchema,
} from '@/features/reports/browse/shared/report-filters.schemas'
import { subtractRatings, sumRatings, totalOf } from '@/features/reports/server/rating-counts'
import { type ReportCountsRepository } from '@/features/reports/server/report-counts.repository'
import { type ReportListService } from '@/features/reports/server/report-list.service'
import { type ListViewer } from '@/features/reports/server/report-visibility.policy'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { type ReportScopesService } from './report-scopes.service'
import { type ReportSettingsRepository } from './report-settings.repository'

const SORT_FIELDS = {
  date: 'createdAt',
  game: 'game.title',
  system: 'game.system.name',
  device: 'device',
  soc: 'soc',
  gpu: 'gpu',
  cpu: 'cpu',
  memory: 'memorySize',
  os: 'os',
  emulator: 'emulator.name',
  rating: 'performance.rank',
  helpful: 'successRate',
  user: 'author.name',
} satisfies Record<ReportSort, string>

const MAX_CHANGES = 3

export class ReportBrowseService {
  constructor(
    private readonly lists: Pick<ReportListService, 'handheldPage' | 'pcPage'>,
    private readonly scopes: ReportScopesService,
    private readonly counts: ReportCountsRepository,
    private readonly settings: ReportSettingsRepository,
  ) {}

  async summary(
    { filters }: z.output<typeof GetReportSummarySchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof ReportSummarySchema>> {
    const unrated = { ...filters, ratings: [] }
    const count = (part: ReportFilters) => this.ratings(part, viewer)
    const [ratings, otherType, sameChip] = await Promise.all([
      count(unrated),
      count(otherTypeFilters(unrated)),
      this.sameChip(unrated, count),
    ])
    return { ratings, otherType, sameChip }
  }

  async page(
    input: z.output<typeof BrowseReportsInputSchema>,
    viewer: ListViewer,
  ): Promise<z.output<typeof BrowseReportsSchema>> {
    const query = await this.scopes.listQuery(input.filters)
    const paging = {
      page: input.page,
      limit: input.limit,
      sortField: SORT_FIELDS[input.sort],
      sortDirection: input.sortDirection,
    }
    if (query.type === 'handheld') {
      const { listings, pagination } = await this.lists.handheldPage(
        { ...query.filters, ...paging },
        viewer,
      )
      return {
        type: 'handheld',
        reports: await this.withVersions('handheld', listings),
        pagination,
      }
    }
    const { pcListings, pagination } = await this.lists.pcPage(
      { ...query.filters, ...paging },
      viewer,
    )
    return { type: 'pc', reports: await this.withVersions('pc', pcListings), pagination }
  }

  async filterChanges(
    { filters }: z.output<typeof GetFilterChangesSchema>,
    viewer: ListViewer,
  ): Promise<FilterChange[]> {
    const changes = await Promise.all(
      possibleFilterChanges(filters).map(async (change) => ({
        change,
        reportCount: totalOf(await this.ratings(applyFilterChange(filters, change), viewer)),
      })),
    )
    return changes
      .filter(({ reportCount }) => reportCount > 0)
      .sort((a, b) => b.reportCount - a.reportCount)
      .slice(0, MAX_CHANGES)
  }

  private async ratings(filters: ReportFilters, viewer: ListViewer) {
    const [groups, ranks] = await Promise.all([
      this.scopes.scope(filters, viewer).then((scope) => this.counts.byRating(scope)),
      this.counts.rankByPerformanceId(),
    ])
    return sumRatings(groups, ranks)
  }

  /** How many reports "Include the same chip" would add to the chosen devices. */
  private async sameChip(
    filters: ReportFilters,
    count: (filters: ReportFilters) => Promise<RatingCounts>,
  ) {
    if (filters.type !== 'handheld' || filters.deviceIds.length === 0) return null
    const [chips, withChips, withoutChips] = await Promise.all([
      this.scopes.chipsOfDevices(filters.deviceIds),
      count({ ...filters, sameChip: true }),
      count({ ...filters, sameChip: false }),
    ])
    return {
      chips: chips.map((chip) => chip.name),
      more: subtractRatings(withChips, withoutChips),
    }
  }

  private async withVersions<Report extends { id: string }>(
    type: ReportFilters['type'],
    reports: Report[],
  ) {
    const versions = await this.settings.emulatorVersions(
      type,
      reports.map((report) => report.id),
    )
    return reports.map((report) => {
      const version = versions.get(report.id)
      return { ...report, emulatorVersion: typeof version === 'string' ? version : null }
    })
  }
}

/** Switching between Handheld and PC keeps what both have, so this is what the other tab shows. */
function otherTypeFilters(filters: ReportFilters): ReportFilters {
  const { gameId, search, searchTitles, ratings, systemIds, emulatorIds, onlyMine } = filters
  return ReportFiltersSchema.parse({
    type: filters.type === 'handheld' ? 'pc' : 'handheld',
    gameId,
    search,
    searchTitles,
    ratings,
    systemIds,
    emulatorIds,
    onlyMine,
  })
}
