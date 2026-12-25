import * as z from 'zod'
import { RATING_COUNT } from '@/data/ratings'
import {
  MAX_FILTER_VALUES,
  MAX_SEARCH_LENGTH,
  type ReportFilters,
  type SettingFilter,
} from '@/features/reports/browse/shared/report-filters.schemas'
import { MAX_SETTING_KEY_LENGTH } from '@/features/reports/browse/shared/setting-key'
import {
  addressQuery,
  decodeText,
  readList,
  readWholeNumber,
  validValues,
  writeParam,
} from '@/features/reports/shared/address-params'
import { GpuFilterIdSchema } from '@/features/reports/shared/pc-graphics'
import { MAX_INT32 } from '@/schemas/common'
import { getRatingEnds, isRatingRange, ratingsBetween } from '@/utils/shown-ratings'
import { PcOs } from '@orm'

const HANDHELD_KEYS = ['deviceIds', 'socIds', 'sameChip'] as const
const PC_KEYS = ['gpuIds', 'cpuIds', 'minMemory', 'maxMemory', 'os'] as const
const SHARED_KEYS = [
  'search',
  'minRating',
  'maxRating',
  'ratings',
  'systemIds',
  'emulatorIds',
  'settings',
  'myListings',
] as const

/** Names that addresses had before. They are read and never written. */
const OLD_KEYS = ['systemId', 'performanceIds'] as const

const FILTER_KEYS: readonly string[] = [...HANDHELD_KEYS, ...PC_KEYS, ...SHARED_KEYS, ...OLD_KEYS]

const IdSchema = z.uuid()
const OldRatingIdSchema = z.coerce.number().int().positive()

function readIds(params: URLSearchParams, key: string): string[] {
  return validValues(readList(params, key), IdSchema, MAX_FILTER_VALUES)
}

function readMemory(params: URLSearchParams, key: string): number | null {
  const amount = readWholeNumber(params, key)
  return amount !== null && amount > 0 && amount <= MAX_INT32 ? amount : null
}

const RankSchema = z.coerce.number().int().min(1).max(RATING_COUNT)

function readRank(params: URLSearchParams, key: string): number | null {
  return RankSchema.nullable().catch(null).parse(readWholeNumber(params, key))
}

/** `minRating` and `maxRating` are the two ends, `ratings` are ranks with a gap between them. */
function readRatings(params: URLSearchParams): number[] {
  const listed = validValues(readList(params, 'ratings'), RankSchema, RATING_COUNT)
  if (listed.length > 0) return listed.length < RATING_COUNT ? listed : []
  const worst = readRank(params, 'minRating') ?? RATING_COUNT
  const best = readRank(params, 'maxRating') ?? 1
  return best <= worst ? ratingsBetween({ worst, best }) : []
}

function writeRatings(params: URLSearchParams, ratings: number[]) {
  if (ratings.length === 0) return
  if (!isRatingRange(ratings)) return writeParam(params, 'ratings', ratings)
  const { worst, best } = getRatingEnds(ratings)
  writeParam(params, 'minRating', worst < RATING_COUNT ? worst : null)
  writeParam(params, 'maxRating', best > 1 ? best : null)
}

/** One parameter per setting: `settings=<field id>:<value>,<value>`. */
function readSettings(params: URLSearchParams): SettingFilter[] {
  const settings = new Map<string, Set<string>>()
  for (const entry of params.getAll('settings')) {
    const separator = entry.indexOf(':')
    const fieldId = IdSchema.safeParse(entry.slice(0, separator))
    if (!fieldId.success) continue
    const values = settings.get(fieldId.data) ?? new Set()
    for (const encoded of entry.slice(separator + 1).split(',')) {
      const value = decodeText(encoded)
      if (value && value.length <= MAX_SETTING_KEY_LENGTH) values.add(value)
    }
    if (values.size > 0) settings.set(fieldId.data, values)
  }
  return [...settings]
    .slice(0, MAX_FILTER_VALUES)
    .map(([fieldId, values]) => ({ fieldId, values: [...values].slice(0, MAX_FILTER_VALUES) }))
}

export function readFilters(params: URLSearchParams, type: ReportFilters['type']): ReportFilters {
  const systemIds = readIds(params, 'systemIds')
  const emulatorIds = readIds(params, 'emulatorIds')
  const shared = {
    search: (params.get('search') ?? '').trim().slice(0, MAX_SEARCH_LENGTH),
    searchTitles: false,
    ratings: readRatings(params),
    systemIds: systemIds.length > 0 ? systemIds : readIds(params, 'systemId'),
    emulatorIds,
    settings: emulatorIds.length === 1 ? readSettings(params) : [],
    onlyMine: params.get('myListings') === 'true',
  }

  if (type === 'handheld') {
    const deviceIds = readIds(params, 'deviceIds')
    return {
      ...shared,
      type,
      deviceIds,
      socIds: readIds(params, 'socIds'),
      sameChip: deviceIds.length > 0 && params.get('sameChip') === 'true',
    }
  }
  return {
    ...shared,
    type,
    gpuIds: validValues(readList(params, 'gpuIds'), GpuFilterIdSchema, MAX_FILTER_VALUES),
    cpuIds: readIds(params, 'cpuIds'),
    minMemory: readMemory(params, 'minMemory'),
    maxMemory: readMemory(params, 'maxMemory'),
    os: validValues(readList(params, 'os'), z.enum(PcOs), MAX_FILTER_VALUES),
  }
}

function encodeSettingValue(value: string): string {
  return value.replace(/[%,]/g, encodeURIComponent)
}

export function writeFilters(params: URLSearchParams, filters: ReportFilters) {
  for (const key of FILTER_KEYS) params.delete(key)

  writeParam(params, 'search', filters.search)
  if (filters.type === 'handheld') {
    writeParam(params, 'deviceIds', filters.deviceIds)
    writeParam(params, 'socIds', filters.socIds)
    writeParam(params, 'sameChip', (filters.sameChip && filters.deviceIds.length > 0) || null)
  } else {
    writeParam(params, 'gpuIds', filters.gpuIds)
    writeParam(params, 'cpuIds', filters.cpuIds)
    writeParam(params, 'minMemory', filters.minMemory)
    writeParam(params, 'maxMemory', filters.maxMemory)
    writeParam(params, 'os', filters.os)
  }
  writeParam(params, 'systemIds', filters.systemIds)
  writeParam(params, 'emulatorIds', filters.emulatorIds)
  if (filters.emulatorIds.length === 1) {
    for (const setting of filters.settings) {
      const values = setting.values.map(encodeSettingValue).join(',')
      params.append('settings', `${setting.fieldId}:${values}`)
    }
  }
  writeRatings(params, filters.ratings)
  writeParam(params, 'myListings', filters.onlyMine || null)
}

/** Games without reports are a choice too, which My device would undo. */
const GAME_SCOPE_KEYS = ['listingFilter', 'hideNoListings']

export function hasFilterParams(params: URLSearchParams): boolean {
  return [...FILTER_KEYS, ...GAME_SCOPE_KEYS].some((key) => params.has(key))
}

/** Older addresses list every rating by its database ID. */
export function readOldRatingIds(params: URLSearchParams): number[] {
  if (['minRating', 'maxRating', 'ratings'].some((key) => params.has(key))) return []
  return validValues(readList(params, 'performanceIds'), OldRatingIdSchema, MAX_FILTER_VALUES)
}

/** The filters that only one type of report has. */
export function hardwareQuery(filters: ReportFilters): string {
  const params = new URLSearchParams()
  writeFilters(params, filters)
  for (const key of SHARED_KEYS) params.delete(key)
  return addressQuery(params)
}

/** The same filters for the other type of report, with that type's own `hardware` query. */
export function withOtherType(filters: ReportFilters, hardware: string): ReportFilters {
  const params = new URLSearchParams(hardware)
  const current = new URLSearchParams()
  writeFilters(current, filters)
  for (const key of SHARED_KEYS) {
    params.delete(key)
    for (const value of current.getAll(key)) params.append(key, value)
  }
  return readFilters(params, filters.type === 'handheld' ? 'pc' : 'handheld')
}
