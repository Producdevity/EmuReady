import * as z from 'zod'
import { RATING_COUNT } from '@/data/ratings'
import { ReportGameSchema } from '@/features/reports/shared/report-parts.schemas'
import { ListingType, SortDirectionSchema } from '@/schemas/common'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'
import { OwnHardwareIdsSchema, ReportFiltersSchema } from './report-filters.schemas'

export const GAMES_PER_PAGE = 48
export const REPORTS_PER_PAGE_OPTIONS = [25, 50, 100] as const

const CountSchema = z.number().int().min(0)

/** The first number counts reports with the best rating. */
const RatingCountsSchema = z.array(CountSchema).length(RATING_COUNT)
export type RatingCounts = z.output<typeof RatingCountsSchema>

const OPTION_FILTERS = [
  'deviceIds',
  'socIds',
  'gpuIds',
  'cpuIds',
  'os',
  'systemIds',
  'emulatorIds',
] as const
const OptionFilterSchema = z.enum(OPTION_FILTERS)
export type OptionFilter = z.output<typeof OptionFilterSchema>

export const GetReportSummarySchema = z.object({ filters: ReportFiltersSchema })

/** No answer depends on the chosen ratings, so moving the slider needs no request. */
export const ReportSummarySchema = z.object({
  ratings: RatingCountsSchema,
  otherType: RatingCountsSchema,
  sameChip: z.object({ chips: z.array(z.string()), more: RatingCountsSchema }).nullable(),
})

const FilterOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  detail: z.string().nullable(),
  /** The brand or maker. */
  group: z.string().nullable(),
  /** Emulators only. */
  logo: z.string().nullish(),
  ratings: RatingCountsSchema,
})
export type FilterOption = z.output<typeof FilterOptionSchema>

export const GetFilterOptionsSchema = z.object({
  filters: ReportFiltersSchema,
  filter: OptionFilterSchema,
})
export const FilterOptionsSchema = z.array(FilterOptionSchema)

export const GetOptionTotalsSchema = z.object({
  type: ListingType,
  gameId: z.uuid().optional(),
})
export const OptionTotalsSchema = z.object({
  options: z.partialRecord(OptionFilterSchema, CountSchema),
  memorySizes: z.array(z.number().int().positive()),
})
export type OptionTotals = z.output<typeof OptionTotalsSchema>

export const GetSelectedOptionsSchema = z.object({ filters: ReportFiltersSchema })
const SelectedOptionSchema = FilterOptionSchema.omit({ ratings: true, group: true, logo: true })
export type SelectedOption = z.output<typeof SelectedOptionSchema>

/** An ID that names nothing is missing from the answer. */
export const SelectedOptionsSchema = z.object({
  options: z.partialRecord(OptionFilterSchema, z.array(SelectedOptionSchema)),
  settings: z.array(
    z.object({
      fieldId: z.uuid(),
      label: z.string(),
      values: z.array(z.object({ key: z.string(), label: z.string() })),
    }),
  ),
})
export type SelectedOptions = z.output<typeof SelectedOptionsSchema>

const GAME_SORTS = ['reports', 'rating', 'title'] as const
export const GameSortSchema = z.enum(GAME_SORTS)
export type GameSort = z.output<typeof GameSortSchema>

const GAME_SCOPES = ['withReports', 'all', 'withoutReports'] as const
const GameScopeSchema = z.enum(GAME_SCOPES)
export type GameScope = z.output<typeof GameScopeSchema>

export const BrowseGamesInputSchema = z
  .object({
    filters: ReportFiltersSchema,
    scope: GameScopeSchema.default('withReports'),
    ownHardwareIds: OwnHardwareIdsSchema,
    sort: GameSortSchema.default('reports'),
    page: z.number().int().positive().default(1),
    limit: z.number().int().positive().max(GAMES_PER_PAGE).default(GAMES_PER_PAGE),
  })
  .superRefine(refinePaginationOffset)

const BrowseGameSchema = ReportGameSchema.extend({
  isPending: z.boolean(),
  /** The rating most matching reports give; null without reports. */
  rank: z.number().int().nullable(),
  reportCount: CountSchema,
  /** The rating on all hardware, or on the own one while none is chosen, if it is another one. */
  otherVerdict: z.object({ hardware: z.enum(['all', 'own']), rank: z.number().int() }).nullable(),
})
export type BrowseGame = z.output<typeof BrowseGameSchema>

export const BrowseGamesSchema = z.object({
  games: z.array(BrowseGameSchema),
  pagination: PaginationResultSchema,
})

const REPORT_SORTS = [
  'date',
  'game',
  'system',
  'device',
  'soc',
  'gpu',
  'cpu',
  'memory',
  'os',
  'emulator',
  'rating',
  'helpful',
  'user',
] as const
export const ReportSortSchema = z.enum(REPORT_SORTS)
export type ReportSort = z.output<typeof ReportSortSchema>

export const BrowseReportsInputSchema = z
  .object({
    filters: ReportFiltersSchema,
    sort: ReportSortSchema.default('date'),
    sortDirection: SortDirectionSchema.default('desc'),
    page: z.number().int().positive().default(1),
    limit: z
      .number()
      .int()
      .positive()
      .max(REPORTS_PER_PAGE_OPTIONS[2])
      .default(REPORTS_PER_PAGE_OPTIONS[0]),
  })
  .superRefine(refinePaginationOffset)

const FILTER_CHANGES = [
  ...OPTION_FILTERS,
  'sameChip',
  'memory',
  'ratings',
  'search',
  'settings',
  'onlyMine',
] as const

export const GetFilterChangesSchema = z.object({ filters: ReportFiltersSchema })
/** What finds reports when the filters match none: a filter to remove, or the same chip to add. */
export const FilterChangesSchema = z.array(
  z.object({ change: z.enum(FILTER_CHANGES), reportCount: z.number().int().positive() }),
)
export type FilterChange = z.output<typeof FilterChangesSchema>[number]

export const GetSettingFieldsSchema = z.object({ type: ListingType, emulatorId: z.uuid() })
export const SettingFieldsSchema = z.array(
  z.object({
    id: z.uuid(),
    label: z.string(),
    category: z.string(),
    isToggle: z.boolean(),
    valueCount: CountSchema,
  }),
)
export type SettingField = z.output<typeof SettingFieldsSchema>[number]

export const GetSettingValuesSchema = z.object({ filters: ReportFiltersSchema, fieldId: z.uuid() })
export const SettingValuesSchema = z.array(
  z.object({
    key: z.string(),
    label: z.string(),
    isDefault: z.boolean(),
    ratings: RatingCountsSchema,
  }),
)
export type SettingValue = z.output<typeof SettingValuesSchema>[number]
