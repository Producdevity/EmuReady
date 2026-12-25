import { type ReportSort } from '@/features/reports/browse/shared/report-browse.schemas'
import { type ReportFilters } from '@/features/reports/browse/shared/report-filters.schemas'
import { type ColumnDefinition } from '@/hooks/useColumnVisibility'
import { type ListingType } from '@/schemas/common'

export const MAX_COLUMNS = 8

export type ReportColumnKey =
  | 'game'
  | 'device'
  | 'soc'
  | 'gpu'
  | 'cpu'
  | 'memory'
  | 'os'
  | 'system'
  | 'emulator'
  | 'rating'
  | 'helpful'
  | 'user'
  | 'date'
  | 'save'
  | 'edit'

export interface ReportColumn extends ColumnDefinition {
  key: ReportColumnKey
  sort?: ReportSort
  /** Pixels that the column needs. */
  minWidth: number
  /** Its part of the space that is left, none for a column that keeps its width. */
  share?: number
}

const GAME: ReportColumn = {
  key: 'game',
  label: 'Game',
  sort: 'game',
  minWidth: 155,
  share: 2,
  alwaysVisible: true,
}
const RATING: ReportColumn = { key: 'rating', label: 'Rating', sort: 'rating', minWidth: 96 }
const DATE: ReportColumn = { key: 'date', label: 'Date', sort: 'date', minWidth: 60 }

const SHARED_COLUMNS: ReportColumn[] = [
  {
    key: 'system',
    label: 'System',
    sort: 'system',
    minWidth: 70,
    share: 0.8,
    defaultVisible: false,
  },
  { key: 'emulator', label: 'Emulator', sort: 'emulator', minWidth: 90, share: 1.3 },
  RATING,
  { key: 'helpful', label: 'Helpful', sort: 'helpful', minWidth: 84 },
  { key: 'user', label: 'User', sort: 'user', minWidth: 78, share: 1 },
  DATE,
]

const SAVE: ReportColumn = { key: 'save', label: 'Save', minWidth: 46, defaultVisible: false }

const EDIT: ReportColumn = { key: 'edit', label: 'Edit', minWidth: 46 }

const HARDWARE_COLUMNS: Record<ListingType, ReportColumn[]> = {
  handheld: [
    { key: 'device', label: 'Device', sort: 'device', minWidth: 110, share: 1.45 },
    { key: 'soc', label: 'Chip', sort: 'soc', minWidth: 80, share: 1.3, defaultVisible: false },
  ],
  pc: [
    { key: 'gpu', label: 'Graphics card', sort: 'gpu', minWidth: 110, share: 1.45 },
    {
      key: 'cpu',
      label: 'Processor',
      sort: 'cpu',
      minWidth: 80,
      share: 1.3,
      defaultVisible: false,
    },
    { key: 'memory', label: 'Memory', sort: 'memory', minWidth: 76, defaultVisible: false },
    {
      key: 'os',
      label: 'Operating system',
      sort: 'os',
      minWidth: 80,
      share: 1,
      defaultVisible: false,
    },
  ],
}

const VIEWER_COLUMNS = { signedOut: [], signedIn: [SAVE], editor: [SAVE, EDIT] }

/** What one game answers for every row. */
export const GAME_COLUMNS: ReportColumnKey[] = ['game', 'system']

/** `editor` may edit the reports of others. */
export type ReportListViewer = keyof typeof VIEWER_COLUMNS

export function getColumns(type: ListingType, viewer: ReportListViewer): ReportColumn[] {
  return [GAME, ...HARDWARE_COLUMNS[type], ...SHARED_COLUMNS, ...VIEWER_COLUMNS[viewer]]
}

/** The columns that would say the same in every row, because one game, device or card is chosen. */
export function getSameColumns(filters: ReportFilters): ReportColumnKey[] {
  return [...(filters.gameId ? GAME_COLUMNS : []), ...getSameHardware(filters)]
}

function getSameHardware(filters: ReportFilters): ReportColumnKey[] {
  if (filters.type === 'pc') return filters.gpuIds.length === 1 ? ['gpu'] : []
  const isOneDevice =
    filters.deviceIds.length === 1 && filters.socIds.length === 0 && !filters.sameChip
  return isOneDevice ? ['device', 'soc'] : []
}

/** The first column names the row and links to the report, so it always stays. */
export function withoutSameColumns(
  columns: ReportColumn[],
  same: ReportColumnKey[],
): ReportColumn[] {
  return columns
    .filter((column) => !same.includes(column.key))
    .map((column, index) => (index === 0 ? { ...column, alwaysVisible: true } : column))
}

/** The columns that make place last come first. One that someone added stays before the others. */
const KEEP_ORDER: ReportColumnKey[] = [
  'game',
  'rating',
  'date',
  'device',
  'gpu',
  'emulator',
  'cpu',
  'soc',
  'system',
  'memory',
  'os',
  'save',
  'edit',
  'helpful',
  'user',
]

export const COLUMN_GAP = 14

const FIXED_COLUMNS = 3

/** Leaves out the columns that have no room in this many pixels, but never the first three. */
export function fitColumns(columns: ReportColumn[], width: number): ReportColumn[] {
  const kept = new Set<ReportColumnKey>()
  let used = -COLUMN_GAP
  for (const key of KEEP_ORDER) {
    const column = columns.find((item) => item.key === key)
    if (!column) continue
    used += column.minWidth + COLUMN_GAP
    if (used > width && kept.size >= FIXED_COLUMNS) break
    kept.add(key)
  }
  return columns.filter((column) => kept.has(column.key))
}
