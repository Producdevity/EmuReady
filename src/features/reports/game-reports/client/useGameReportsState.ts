import { useCallback } from 'react'
import { z } from 'zod'
import { useUrlParams } from '@/hooks/useUrlParams'
import { parseArrayParam, parseNumberArrayParam } from '@/utils/parse-params'
import { PcOs } from '@orm'
import {
  GameReportSortSchema,
  type GameReportSort,
  type GetGameHandheldReportsSchema,
  type GetGamePcReportsSchema,
} from '../shared/game-report-list.schemas'

export type GameReportType = 'handheld' | 'pc'

export type GameReportFilterKey =
  | 'deviceIds'
  | 'cpuIds'
  | 'gpuIds'
  | 'os'
  | 'emulatorIds'
  | 'performanceIds'

const FILTER_KEYS: GameReportFilterKey[] = [
  'deviceIds',
  'cpuIds',
  'gpuIds',
  'os',
  'emulatorIds',
  'performanceIds',
]

const ReportTypeParamSchema = z.enum(['handheld', 'pc']).nullable().catch(null)
const SortParamSchema = GameReportSortSchema.catch('newest')
const IdsParamSchema = z.array(z.string().uuid()).catch([])
const OsParamSchema = z.array(z.nativeEnum(PcOs)).catch([])

/** The report type, filters, sort and page of a game page, kept in the address so they can be shared. */
export function useGameReportsState() {
  const { params, changeParams } = useUrlParams()

  const pageParam = Math.floor(Number(params.get('page')))

  const update = useCallback(
    (updates: Record<string, string | number | (string | number)[] | null>, push = false) => {
      changeParams(
        (next) => {
          for (const [key, value] of Object.entries(updates)) {
            const isEmpty = Array.isArray(value) ? value.length === 0 : value === null
            if (isEmpty) next.delete(key)
            else next.set(key, Array.isArray(value) ? JSON.stringify(value) : String(value))
          }
          if (!('page' in updates)) next.delete('page')
        },
        { push },
      )
    },
    [changeParams],
  )

  const setFilter = useCallback(
    (key: GameReportFilterKey, values: (string | number)[]) => update({ [key]: values }),
    [update],
  )

  const clearFilters = useCallback(
    () => update(Object.fromEntries(FILTER_KEYS.map((key) => [key, null]))),
    [update],
  )

  const setType = useCallback(
    (type: GameReportType) =>
      update({
        reports: type,
        sort: null,
        ...Object.fromEntries(FILTER_KEYS.map((key) => [key, null])),
      }),
    [update],
  )

  const setSort = useCallback(
    (sort: GameReportSort) => update({ sort: sort === 'newest' ? null : sort }),
    [update],
  )

  const setPage = useCallback(
    (page: number) => update({ page: page > 1 ? page : null }, true),
    [update],
  )

  const showLastPage = useCallback(
    (lastPage: number) => update({ page: lastPage > 1 ? lastPage : null }),
    [update],
  )

  return {
    type: ReportTypeParamSchema.parse(params.get('reports')),
    page: Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1,
    sort: SortParamSchema.parse(params.get('sort')),
    deviceIds: IdsParamSchema.parse(parseArrayParam(params.get('deviceIds'))),
    cpuIds: IdsParamSchema.parse(parseArrayParam(params.get('cpuIds'))),
    gpuIds: IdsParamSchema.parse(parseArrayParam(params.get('gpuIds'))),
    osList: OsParamSchema.parse(parseArrayParam(params.get('os'))),
    emulatorIds: IdsParamSchema.parse(parseArrayParam(params.get('emulatorIds'))),
    performanceIds: parseNumberArrayParam(params.get('performanceIds')),
    setType,
    setFilter,
    clearFilters,
    setSort,
    setPage,
    showLastPage,
  }
}

export type GameReportsState = ReturnType<typeof useGameReportsState>

export function handheldReportsInput(
  gameId: string,
  state: GameReportsState,
): z.input<typeof GetGameHandheldReportsSchema> {
  return {
    gameId,
    page: state.page,
    sort: state.sort,
    deviceIds: state.deviceIds,
    emulatorIds: state.emulatorIds,
    performanceIds: state.performanceIds,
  }
}

export function pcReportsInput(
  gameId: string,
  state: GameReportsState,
): z.input<typeof GetGamePcReportsSchema> {
  return {
    gameId,
    page: state.page,
    sort: state.sort,
    cpuIds: state.cpuIds,
    gpuIds: state.gpuIds,
    osList: state.osList,
    emulatorIds: state.emulatorIds,
    performanceIds: state.performanceIds,
  }
}
