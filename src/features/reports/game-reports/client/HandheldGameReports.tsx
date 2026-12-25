'use client'

import { Gamepad, MonitorSmartphone } from 'lucide-react'
import { useEffect, useEffectEvent, useMemo, useRef } from 'react'
import { MultiSelect } from '@/components/ui'
import { type SelectOption } from '@/components/ui/form/combobox/types'
import { filterAnalytics } from '@/lib/analytics/filterAnalytics'
import { api } from '@/lib/api'
import { brandedName } from '@/utils/hardware-label'
import { deviceFacetOptions, emulatorFacetOptions, namesOf } from './game-report-options'
import { type GameReportsView } from './game-reports-view'
import { GameRatingOverview } from './GameRatingOverview'
import { GameReportFilters } from './GameReportFilters'
import { GameReportsLayout } from './GameReportsLayout'
import { GameReportsList } from './GameReportsList'
import { GameReportsResults } from './GameReportsResults'
import { MyDevicesFilter } from './MyDevicesFilter'
import { type GameRating } from './useGameRatings'
import { handheldReportsInput } from './useGameReportsState'
import { useMyDevices } from './useMyDevices'

export function HandheldGameReports(props: GameReportsView) {
  const state = props.state
  const facets = props.facets.handheld
  const deviceOptions = useMemo(() => deviceFacetOptions(facets.devices), [facets])
  const emulatorOptions = useMemo(() => emulatorFacetOptions(facets.emulators), [facets])

  const myDevices = useMyDevices(facets.devices)
  const isMyDevicesOn = myDevices.ids.length > 0 && sameIds(state.deviceIds, myDevices.ids)

  const activeCount = [state.deviceIds, state.emulatorIds].filter((ids) => ids.length > 0).length
  const hasActiveFilters = activeCount > 0 || state.performanceIds.length > 0

  const applyDefault = useEffectEvent(() => {
    if (hasActiveFilters || myDevices.ids.length === 0) return
    state.adjustFilter('deviceIds', myDevices.ids)
  })
  const defaultChecked = useRef(false)
  useEffect(() => {
    if (defaultChecked.current || !myDevices.isLoaded) return
    defaultChecked.current = true
    if (myDevices.isDefault) applyDefault()
  }, [myDevices.isLoaded, myDevices.isDefault])

  const query = api.gameReports.handheld.useQuery(handheldReportsInput(props.gameId, state), {
    placeholderData: (previous) => previous,
  })

  function handleDeviceChange(values: string[], selected: SelectOption[]) {
    state.setFilter('deviceIds', values)
    filterAnalytics.select(
      'handheld',
      'device',
      selected.map((option) => option.name),
    )
  }

  function handleEmulatorChange(values: string[]) {
    state.setFilter('emulatorIds', values)
    filterAnalytics.select('handheld', 'emulator', namesOf(emulatorOptions, values))
  }

  function handleMinimumChange(ratings: GameRating[]) {
    state.adjustFilter(
      'performanceIds',
      ratings.map((rating) => rating.id),
    )
    filterAnalytics.select(
      'handheld',
      'performance',
      ratings.map((rating) => rating.label),
    )
  }

  function handleMyDevicesToggle() {
    const values = isMyDevicesOn ? [] : myDevices.ids
    state.setFilter('deviceIds', values)
    filterAnalytics.select('handheld', 'device', namesOf(deviceOptions, values))
  }

  function handleClearFilters() {
    state.clearFilters()
    filterAnalytics.clearAll('handheld')
  }

  return (
    <GameReportsLayout
      tabs={props.tabs}
      overview={
        <GameRatingOverview
          performance={facets.performance}
          total={facets.total}
          selectedIds={state.performanceIds}
          onMinimumChange={handleMinimumChange}
        />
      }
      filters={
        facets.total > 0 && (
          <GameReportFilters
            activeCount={activeCount}
            canClear={hasActiveFilters}
            onClear={handleClearFilters}
          >
            <MyDevicesFilter
              myDevices={myDevices}
              isOn={isMyDevicesOn}
              onToggle={handleMyDevicesToggle}
            />
            <MultiSelect
              label="Devices"
              leftIcon={<MonitorSmartphone className="size-4" />}
              value={state.deviceIds}
              onChange={handleDeviceChange}
              options={deviceOptions}
              placeholder={`All ${deviceOptions.length}`}
              maxDisplayed={1}
            />
            <MultiSelect
              label="Emulators"
              leftIcon={<Gamepad className="size-4" />}
              value={state.emulatorIds}
              onChange={handleEmulatorChange}
              options={emulatorOptions}
              placeholder={`All ${emulatorOptions.length}`}
              maxDisplayed={1}
            />
          </GameReportFilters>
        )
      }
      results={
        <GameReportsResults
          gameId={props.gameId}
          type="handheld"
          total={facets.total}
          state={state}
          query={query}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={handleClearFilters}
          onPageChange={props.onPageChange}
          notice={
            myDevices.hasPreferences &&
            myDevices.ids.length === 0 && (
              <p className="rounded-card bg-well px-4.5 py-3.5 shadow-sunken">
                There are no Handheld Reports for this game on your saved devices.
              </p>
            )
          }
        >
          <GameReportsList
            type="handheld"
            hardwareLabel="Device"
            reports={query.data?.items ?? []}
            hardwareOf={(report) => ({
              name: brandedName(report.device),
              details: report.device.soc?.name ?? null,
            })}
            canEdit={props.canEdit}
          />
        </GameReportsResults>
      }
    />
  )
}

function sameIds(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  const set = new Set(a)
  return b.every((id) => set.has(id))
}
