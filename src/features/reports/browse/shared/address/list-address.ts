import {
  type GameScope,
  type GameSort,
  GameSortSchema,
  REPORTS_PER_PAGE_OPTIONS,
  type ReportSort,
  ReportSortSchema,
} from '@/features/reports/browse/shared/report-browse.schemas'
import { readWholeNumber, writeParam } from '@/features/reports/shared/address-params'
import { ListingType } from '@/schemas/common'
import { type SortDirection } from '@/types/api'

export type ReportsPerPage = (typeof REPORTS_PER_PAGE_OPTIONS)[number]

export interface GameListAddress {
  scope: GameScope
  sort: GameSort
  page: number
}

export interface ReportListAddress {
  sort: ReportSort
  sortDirection: SortDirection
  page: number
  limit: ReportsPerPage
}

/** `sortField` in older addresses, and `sort` in those of a game. */
const OLD_REPORT_SORTS = new Map<string | null, ReportSort>([
  ['performance', 'rating'],
  ['game.title', 'game'],
  ['game.system.name', 'system'],
  ['device', 'device'],
  ['cpu', 'cpu'],
  ['gpu', 'gpu'],
  ['memorySize', 'memory'],
  ['emulator.name', 'emulator'],
  ['performance.rank', 'rating'],
  ['successRate', 'helpful'],
  ['author.name', 'user'],
  ['createdAt', 'date'],
])

const DESCENDING_FIRST: readonly ReportSort[] = ['date', 'helpful', 'memory']

/** Newest, best, most or A first. */
export function firstDirection(sort: ReportSort): SortDirection {
  return DESCENDING_FIRST.includes(sort) ? 'desc' : 'asc'
}

function readPage(params: URLSearchParams): number {
  return Math.max(readWholeNumber(params, 'page') ?? 1, 1)
}

export function isReportsPerPage(value: number | null): value is ReportsPerPage {
  return REPORTS_PER_PAGE_OPTIONS.some((option) => option === value)
}

export function readGamesType(params: URLSearchParams): ListingType {
  return params.get('type') === 'pc' ? 'pc' : 'handheld'
}

/** The kind of reports that the page of a game shows, or null for the one that has some. */
export function readGameReportType(params: URLSearchParams): ListingType | null {
  return ListingType.nullable().catch(null).parse(params.get('reports'))
}

export function readGameList(params: URLSearchParams): GameListAddress {
  const sort = GameSortSchema.safeParse(params.get('sort'))
  return {
    scope: readScope(params),
    sort: sort.success ? sort.data : 'reports',
    page: readPage(params),
  }
}

function readScope(params: URLSearchParams): GameScope {
  switch (params.get('listingFilter')) {
    case 'all':
      return 'all'
    case 'noListings':
      return 'withoutReports'
    case 'withListings':
      return 'withReports'
    default:
      return params.get('hideNoListings') === 'false' ? 'all' : 'withReports'
  }
}

const SCOPE_PARAMS: Record<GameScope, string | null> = {
  withReports: null,
  all: 'all',
  withoutReports: 'noListings',
}

export function writeGameList(params: URLSearchParams, list: GameListAddress) {
  params.delete('hideNoListings')
  writeParam(params, 'listingFilter', SCOPE_PARAMS[list.scope])
  writeParam(params, 'sort', list.sort === 'reports' ? null : list.sort)
  writeParam(params, 'page', list.page > 1 ? list.page : null)
}

export function readReportList(
  params: URLSearchParams,
  savedLimit: ReportsPerPage,
): ReportListAddress {
  const parsed = ReportSortSchema.safeParse(params.get('sort'))
  const sort = parsed.success
    ? parsed.data
    : (OLD_REPORT_SORTS.get(params.get('sort')) ?? OLD_REPORT_SORTS.get(params.get('sortField')))
  const direction = params.get('sortDirection')
  const limit = readWholeNumber(params, 'limit')
  return {
    sort: sort ?? 'date',
    sortDirection:
      sort && (direction === 'asc' || direction === 'desc')
        ? direction
        : firstDirection(sort ?? 'date'),
    page: readPage(params),
    limit: isReportsPerPage(limit) ? limit : savedLimit,
  }
}

export function writeReportList(params: URLSearchParams, list: ReportListAddress) {
  const isFirstDirection = list.sortDirection === firstDirection(list.sort)
  params.delete('sortField')
  writeParam(params, 'sort', list.sort === 'date' && isFirstDirection ? null : list.sort)
  writeParam(params, 'sortDirection', isFirstDirection ? null : list.sortDirection)
  writeParam(params, 'page', list.page > 1 ? list.page : null)
  writeParam(params, 'limit', list.limit === REPORTS_PER_PAGE_OPTIONS[0] ? null : list.limit)
}
