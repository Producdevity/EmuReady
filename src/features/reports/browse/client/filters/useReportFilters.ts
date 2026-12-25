import { useCallback, useEffect, useRef } from 'react'
import { isDeepEqual } from 'remeda'
import storageKeys from '@/data/storageKeys'
import { type Address } from '@/features/reports/browse/client/address/useAddress'
import { useFilterState } from '@/features/reports/browse/client/address/useFilterState'
import {
  isMyHardwareOn,
  replaceMyDevices,
  toggleMyHardware,
} from '@/features/reports/browse/client/hardware/my-hardware'
import { type MyDevice, useMyDevices } from '@/features/reports/browse/client/hardware/useMyDevices'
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
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { filterAnalytics, type SelectableFilter } from '@/lib/analytics/filterAnalytics'
import { BooleanPreferenceSchema } from '@/schemas/preferences'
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

interface Options {
  address: Address
  type: ReportFilters['type']
  /** Limits everything to one game. My device is then not added to an empty address. */
  gameId?: string
  /** Search game titles only. */
  searchTitles?: boolean
  onTypeChange: (filters: ReportFilters) => void
}

/** Everything the filter column and the lists need: what is chosen, its names and how to change it. */
export function useReportFilters(options: Options) {
  const { address, type, gameId, searchTitles } = options
  const state = useFilterState(address, type)
  const { filters } = state
  const myDevices = useMyDevices()
  const myGraphics = useMyGraphics({ enabled: type === 'pc' })
  const mine = {
    deviceIds: myDevices.devices.map((device) => device.id),
    gpuIds: myGraphics.map((card) => card.id),
  }
  const [usesMyDevice, setUsesMyDevice] = useLocalStorage(
    storageKeys.reportFilters.usesMyDevice,
    true,
    BooleanPreferenceSchema,
  )
  const isOverTime = useTimeLimit(SAVED_DEVICES_LIMIT_MS)
  const oldRatings = useOldRatings(address.params)

  // An address without filters gets My device, unless it became empty by a choice on this page.
  const isOpenedEmpty =
    type === 'handheld' &&
    !gameId &&
    usesMyDevice &&
    !address.isChosen &&
    !hasFilterParams(address.params)
  const isWaitingForDevices = isOpenedEmpty && myDevices.isPending && !isOverTime
  const addsMyDevice = isOpenedEmpty && !myDevices.isPending && mine.deviceIds.length > 0

  const isReady = !isWaitingForDevices && !addsMyDevice && !oldRatings.isPending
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
    if (addsMyDevice) replaceFilters(toggleMyHardware(filters, mine))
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
    if (oldRatings.minRating !== null) {
      replaceFilters({ ...filters, minRating: oldRatings.minRating })
    }
  }, [filters, oldRatings.minRating, replaceFilters])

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
    if (isOn !== isMyHardwareOn(filters, mine)) setUsesMyDevice(isOn, { notifyOnError: false })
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
    const isFirstVisit = hardware === null && usesMyDevice && !gameId
    options.onTypeChange(
      isFirstVisit && next.type === 'handheld' ? toggleMyHardware(next, mine) : next,
    )
  }

  return {
    type,
    filters,
    applied,
    written: state.written,
    isReady,
    activeCount: countActiveFilters(filters),
    names,
    myDevices,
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
      setUsesMyDevice(true, { notifyOnError: false })
      change({ ...filters, deviceIds, socIds: [], sameChip: false })
    },
    clear,
    switchType,
  }
}

export type ReportFilterControls = ReturnType<typeof useReportFilters>
