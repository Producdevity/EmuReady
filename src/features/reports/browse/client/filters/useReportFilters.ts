import { useCallback, useEffect, useRef } from 'react'
import { isDeepEqual } from 'remeda'
import { type Address } from '@/features/reports/browse/client/address/useAddress'
import { useFilterState } from '@/features/reports/browse/client/address/useFilterState'
import {
  isMyHardwareOn,
  replaceMyDevices,
  toggleMyHardware,
} from '@/features/reports/browse/client/hardware/my-hardware'
import { useMyGraphics } from '@/features/reports/browse/client/hardware/useMyGraphics'
import {
  hasFilterParams,
  withOtherType,
  writeFilters,
} from '@/features/reports/browse/shared/address/filter-address'
import { countActiveFilters } from '@/features/reports/browse/shared/filter-edits'
import {
  type ReportFilters,
  ReportFiltersSchema,
} from '@/features/reports/browse/shared/report-filters.schemas'
import { type MyDevice, useMyDevices } from '@/hooks/useMyDevices'
import { filterAnalytics, type SelectableFilter } from '@/lib/analytics/filterAnalytics'
import { recallHardware, rememberHardware } from './other-type-memory'
import { useOldRatings } from './useOldRatings'
import { useSelectedOptions } from './useSelectedOptions'
import { useTimeLimit } from './useTimeLimit'

/** After this the list loads without the saved devices, so a slow account never blocks it. */
const SAVED_DEVICES_LIMIT_MS = 3000

export interface FilterEvent {
  name: SelectableFilter
  /** The names of all values the filter has after the change. */
  labels: string[]
}

export type StartsWithMine = boolean | 'pending'

interface Options {
  address: Address
  type: ReportFilters['type']
  /** Limits everything to one game. */
  gameId?: string
  /** Search game titles only. */
  searchTitles?: boolean
  /** The page shows rows that the server sent, which only someone without saved devices sees. */
  hasServerRows?: boolean
  /** Whether an address without filters gets the own hardware. */
  startsWithMine?: StartsWithMine
  onTypeChange: (filters: ReportFilters) => void
}

/** Everything the filter column and the lists need: what is chosen, its names and how to change it. */
export function useReportFilters(options: Options) {
  const { address, type, gameId, searchTitles, startsWithMine = true } = options
  const state = useFilterState(address, type)
  const { filters } = state
  const myDevices = useMyDevices()
  const myGraphics = useMyGraphics({ enabled: type === 'pc' })
  const mine = {
    deviceIds: myDevices.devices.map((device) => device.id),
    gpuIds: myGraphics.map((card) => card.id),
  }
  const start = {
    deviceIds: myDevices.isStart ? mine.deviceIds : [],
    socIds: myDevices.startChipIds,
  }
  const isOverTime = useTimeLimit(SAVED_DEVICES_LIMIT_MS)
  const oldRatings = useOldRatings(address.params)

  // An address without filters gets the own hardware, unless it became empty by a choice on this page.
  const isOpenedEmpty =
    type === 'handheld' &&
    startsWithMine !== false &&
    !address.isChosen &&
    !hasFilterParams(address.params)
  const isStartPending = myDevices.isPending || startsWithMine === 'pending'
  const isWaitingForHardware = isOpenedEmpty && isStartPending && !isOverTime
  const addsHardware =
    isOpenedEmpty && !isStartPending && start.deviceIds.length + start.socIds.length > 0

  const isReady = !isWaitingForHardware && !addsHardware && !oldRatings.isPending
  const applied: ReportFilters = {
    ...state.applied,
    gameId,
    searchTitles: searchTitles ?? false,
  }
  const names = useSelectedOptions(state.applied, isReady)

  const replaceFilters = useCallback(
    (next: ReportFilters) =>
      address.change((params) => writeFilters(params, next), { replace: true }),
    [address],
  )

  useEffect(() => {
    if (addsHardware && filters.type === 'handheld') replaceFilters({ ...filters, ...start })
  })

  // My devices can also be changed in the header. A list that shows them then follows.
  const shownDeviceIds = useRef(mine.deviceIds)
  useEffect(() => {
    const before = { ...mine, deviceIds: shownDeviceIds.current }
    if (isDeepEqual(before.deviceIds, mine.deviceIds)) return
    shownDeviceIds.current = mine.deviceIds
    if (filters.type === 'handheld' && isMyHardwareOn(filters, before)) {
      replaceFilters(replaceMyDevices(filters, before.deviceIds, mine.deviceIds))
    }
  })

  useEffect(() => {
    if (oldRatings.ratings) replaceFilters({ ...filters, ratings: oldRatings.ratings })
  }, [filters, oldRatings.ratings, replaceFilters])

  useEffect(() => {
    if (names.known && !isDeepEqual(names.known, state.applied)) replaceFilters(names.known)
  }, [names.known, replaceFilters, state.applied])

  function change(next: ReportFilters, event?: FilterEvent) {
    keepMyDeviceChoice(next)
    state.change(next)
    if (event) filterAnalytics.select(type, event.name, event.labels)
  }

  function keepMyDeviceChoice(next: ReportFilters) {
    if (type !== 'handheld' || mine.deviceIds.length === 0) return
    const isOn = isMyHardwareOn(next, mine)
    if (isOn !== isMyHardwareOn(filters, mine)) myDevices.setIsStart(isOn)
  }

  function clear(writeMore?: (params: URLSearchParams) => void) {
    const empty = ReportFiltersSchema.parse({ type })
    keepMyDeviceChoice(empty)
    state.change(empty, writeMore)
    filterAnalytics.clearAll(type)
  }

  function switchType() {
    rememberHardware(filters)
    const hardware = recallHardware(type === 'handheld' ? 'pc' : 'handheld')
    const next = withOtherType(filters, hardware ?? '')
    const isFirstVisit = hardware === null && !gameId
    options.onTypeChange(isFirstVisit && next.type === 'handheld' ? { ...next, ...start } : next)
  }

  return {
    type,
    filters,
    applied,
    written: state.written,
    isReady,
    keepsServerRows: isReady || (isWaitingForHardware && myDevices.keepsServerRows),
    /** Set when neither the saved devices nor the account can change the rows anymore. */
    isSettled: isReady && (!myDevices.isPending || isOverTime),
    activeCount: countActiveFilters(filters),
    names,
    myDevices,
    hasNoDevices: myDevices.devices.length === 0 && (options.hasServerRows || !myDevices.isPending),
    myGraphics,
    isMineOn: isMyHardwareOn(filters, mine),
    ownHardwareIds: type === 'handheld' ? mine.deviceIds : mine.gpuIds,
    change,
    changeGradually: state.changeGradually,
    finishChange: state.finishChange,
    toggleMine: () =>
      change(toggleMyHardware(filters, mine), {
        name: 'my_device',
        labels: isMyHardwareOn(filters, mine)
          ? []
          : (type === 'handheld' ? myDevices.devices : myGraphics).map(({ name }) => name),
      }),
    /** Shows results for the devices that were just chosen as own ones. */
    showMyDevices: (devices: MyDevice[]) => {
      const deviceIds = devices.map((device) => device.id)
      if (filters.type !== 'handheld' || deviceIds.length === 0) return
      myDevices.setIsStart(true)
      change({ ...filters, deviceIds, socIds: [], sameChip: false })
    },
    clear,
    switchType,
  }
}

export type ReportFilterControls = ReturnType<typeof useReportFilters>
