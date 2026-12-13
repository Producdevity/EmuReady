'use client'

import { useUser } from '@clerk/nextjs'
import { Gamepad, MonitorSmartphone, Rocket, Settings2, UserCheck } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useEffectEvent, useMemo, useRef } from 'react'
import { Button, MultiSelect } from '@/components/ui'
import { type SelectOption } from '@/components/ui/form/combobox/types'
import { CACHE_DURATIONS } from '@/data/constants'
import { filterAnalytics } from '@/lib/analytics/filterAnalytics'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { formatCountLabel } from '@/utils/text'
import {
  deviceFacetOptions,
  emulatorFacetOptions,
  namesOf,
  performanceFacetOptions,
} from './game-report-options'
import { GameReportsResults } from './GameReportsResults'
import { GameReportsTable } from './GameReportsTable'
import { type GameReportsState } from './useGameReportsState'
import { brandedName } from '../shared/game-report-hardware'
import type { GameReportFacets } from '../shared/game-report-list.schemas'

interface Props {
  gameId: string
  facets: GameReportFacets['handheld']
  state: GameReportsState
  canEdit: boolean
  onPageChange: (page: number) => void
}

/** Handheld filter controller: applies a change, then sends `filter_change` once. */
export function HandheldGameReports(props: Props) {
  const state = props.state
  const deviceOptions = useMemo(() => deviceFacetOptions(props.facets.devices), [props.facets])
  const emulatorOptions = useMemo(
    () => emulatorFacetOptions(props.facets.emulators),
    [props.facets],
  )
  const performanceOptions = useMemo(
    () => performanceFacetOptions(props.facets.performance),
    [props.facets],
  )

  const myDevices = useMyDevices(props.facets.devices)
  const isMyDevicesOn = myDevices.ids.length > 0 && sameIds(state.deviceIds, myDevices.ids)

  const hasActiveFilters =
    state.deviceIds.length > 0 || state.emulatorIds.length > 0 || state.performanceIds.length > 0

  const applyDefault = useEffectEvent(() => {
    if (hasActiveFilters || myDevices.ids.length === 0) return
    state.setFilter('deviceIds', myDevices.ids)
  })
  const defaultChecked = useRef(false)
  useEffect(() => {
    if (defaultChecked.current || !myDevices.isLoaded) return
    defaultChecked.current = true
    if (myDevices.isDefault) applyDefault()
  }, [myDevices.isLoaded, myDevices.isDefault])

  const query = api.gameReports.handheld.useQuery(
    {
      gameId: props.gameId,
      page: state.page,
      sort: state.sort,
      deviceIds: state.deviceIds,
      emulatorIds: state.emulatorIds,
      performanceIds: state.performanceIds,
    },
    { placeholderData: (previous) => previous },
  )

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

  function handlePerformanceChange(values: string[]) {
    state.setFilter('performanceIds', values.map(Number))
    filterAnalytics.select('handheld', 'performance', namesOf(performanceOptions, values))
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

  const addHref = `/listings/new?gameId=${props.gameId}`

  return (
    <GameReportsResults
      noun="Handheld Report"
      addHref={addHref}
      total={props.facets.total}
      hasActiveFilters={hasActiveFilters}
      onClearFilters={handleClearFilters}
      sort={state.sort}
      onSortChange={state.setSort}
      query={query}
      page={state.page}
      onPageChange={props.onPageChange}
      onPageOutOfRange={state.showLastPage}
      filters={
        <>
          <MultiSelect
            label="Devices"
            leftIcon={<MonitorSmartphone className="h-4 w-4" />}
            value={state.deviceIds}
            onChange={handleDeviceChange}
            options={deviceOptions}
            placeholder="All devices"
            maxDisplayed={1}
          />
          <MultiSelect
            label="Emulators"
            leftIcon={<Gamepad className="h-4 w-4" />}
            value={state.emulatorIds}
            onChange={handleEmulatorChange}
            options={emulatorOptions}
            color="orange"
            placeholder="All emulators"
            maxDisplayed={1}
          />
          <MultiSelect
            label="Performance"
            leftIcon={<Rocket className="h-4 w-4" />}
            value={state.performanceIds.map(String)}
            onChange={handlePerformanceChange}
            options={performanceOptions}
            color="red"
            placeholder="All performance levels"
            maxDisplayed={1}
          />
        </>
      }
      quickFilters={
        myDevices.hasPreferences
          ? myDevices.ids.length > 0 && (
              <Button
                variant={isMyDevicesOn ? 'primary' : 'outline'}
                size="sm"
                aria-pressed={isMyDevicesOn}
                onClick={handleMyDevicesToggle}
              >
                <UserCheck className="h-4 w-4" />
                My devices
                <span className={cn('text-xs', isMyDevicesOn ? 'opacity-90' : 'text-gray-500')}>
                  {myDevices.reportCount}
                </span>
              </Button>
            )
          : myDevices.isSignedIn && (
              <Button asChild variant="link" size="sm" className="px-0">
                <Link href="/profile?tab=devices">
                  <Settings2 className="h-4 w-4" />
                  Save your devices to filter by them
                </Link>
              </Button>
            )
      }
      notice={
        myDevices.hasPreferences &&
        myDevices.ids.length === 0 && (
          <div className="flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm sm:flex-row sm:items-center sm:justify-between dark:border-blue-800 dark:bg-blue-900/20">
            <p className="text-blue-900 dark:text-blue-100">
              None of your saved devices has a Handheld Report for this game yet. Tested it on one
              of them? Your report would be the first.
            </p>
            <Button asChild variant="primary" size="sm">
              <Link href={addHref}>Add a Handheld Report</Link>
            </Button>
          </div>
        )
      }
    >
      <GameReportsTable
        hardwareLabel="Device"
        reports={query.data?.items ?? []}
        hardwareOf={(report) => ({
          name: brandedName(report.device),
          details: report.device.soc?.name ?? null,
        })}
        detailHref={(id) => `/listings/${id}`}
        editHref={props.canEdit ? (id) => `/admin/listings/${id}/edit` : null}
      />
    </GameReportsResults>
  )
}

/** Devices with reports for this game that match the viewer's saved devices or SoCs. */
function useMyDevices(devices: GameReportFacets['handheld']['devices']) {
  const user = useUser()
  const preferencesQuery = api.userPreferences.get.useQuery(undefined, {
    enabled: user.isSignedIn === true,
    staleTime: CACHE_DURATIONS.SHORT,
    gcTime: CACHE_DURATIONS.MEDIUM,
  })
  const preferences = preferencesQuery.data

  return useMemo(() => {
    const deviceIds = new Set(preferences?.devicePreferences.map((pref) => pref.deviceId))
    const socIds = new Set(preferences?.socPreferences.map((pref) => pref.socId))
    const mine = devices.filter(
      (device) => deviceIds.has(device.id) || (device.soc !== null && socIds.has(device.soc.id)),
    )
    return {
      isSignedIn: user.isSignedIn === true,
      isLoaded: user.isLoaded && (user.isSignedIn !== true || preferences !== undefined),
      isDefault: Boolean(preferences?.defaultToUserDevices || preferences?.defaultToUserSocs),
      hasPreferences: deviceIds.size > 0 || socIds.size > 0,
      ids: mine.map((device) => device.id),
      reportCount: formatCountLabel(
        'report',
        mine.reduce((sum, device) => sum + device.count, 0),
      ),
    }
  }, [devices, preferences, user.isLoaded, user.isSignedIn])
}

function sameIds(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false
  const set = new Set(a)
  return b.every((id) => set.has(id))
}
