'use client'

import { Cpu, Gamepad2, HardDrive, Laptop } from 'lucide-react'
import { useMemo } from 'react'
import { MultiSelect } from '@/components/ui'
import { type SelectOption } from '@/components/ui/form/combobox/types'
import { PC_OS_LABELS } from '@/data/pc-os'
import { osName } from '@/features/reports/game-reports/shared/game-report-hardware'
import { filterAnalytics } from '@/lib/analytics/filterAnalytics'
import { api } from '@/lib/api'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { PcOs } from '@orm'
import {
  cpuFacetOptions,
  emulatorFacetOptions,
  gpuFacetOptions,
  namesOf,
  osFacetOptions,
} from './game-report-options'
import { type GameReportsView } from './game-reports-view'
import { GameRatingOverview } from './GameRatingOverview'
import { GameReportFilters } from './GameReportFilters'
import { GameReportsLayout } from './GameReportsLayout'
import { GameReportsList } from './GameReportsList'
import { GameReportsResults } from './GameReportsResults'
import { type GameRating } from './useGameRatings'
import { pcReportsInput } from './useGameReportsState'

const PC_OS_VALUES = new Set<string>(Object.values(PcOs))

export function PcGameReports(props: GameReportsView) {
  const state = props.state
  const facets = props.facets.pc
  const cpuOptions = useMemo(() => cpuFacetOptions(facets.cpus), [facets])
  const gpuOptions = useMemo(() => gpuFacetOptions(facets), [facets])
  const osOptions = useMemo(() => osFacetOptions(facets.os), [facets])
  const emulatorOptions = useMemo(() => emulatorFacetOptions(facets.emulators), [facets])

  const activeCount = [state.cpuIds, state.gpuIds, state.osList, state.emulatorIds].filter(
    (values) => values.length > 0,
  ).length
  const hasActiveFilters = activeCount > 0 || state.performanceIds.length > 0

  const query = api.gameReports.pc.useQuery(pcReportsInput(props.gameId, state), {
    placeholderData: (previous) => previous,
  })

  function handleCpuChange(values: string[], selected: SelectOption[]) {
    state.setFilter('cpuIds', values)
    filterAnalytics.select(
      'pc',
      'cpu',
      selected.map((option) => option.name),
    )
  }

  function handleGpuChange(values: string[], selected: SelectOption[]) {
    state.setFilter('gpuIds', values)
    filterAnalytics.select(
      'pc',
      'gpu',
      selected.map((option) => option.name),
    )
  }

  function handleOsChange(values: string[]) {
    const osList = values.filter((value) => PC_OS_VALUES.has(value))
    state.setFilter('os', osList)
    filterAnalytics.select('pc', 'os', namesOf(osOptions, osList))
  }

  function handleEmulatorChange(values: string[]) {
    state.setFilter('emulatorIds', values)
    filterAnalytics.select('pc', 'emulator', namesOf(emulatorOptions, values))
  }

  function handleMinimumChange(ratings: GameRating[]) {
    state.adjustFilter(
      'performanceIds',
      ratings.map((rating) => rating.id),
    )
    filterAnalytics.select(
      'pc',
      'performance',
      ratings.map((rating) => rating.label),
    )
  }

  function handleClearFilters() {
    state.clearFilters()
    filterAnalytics.clearAll('pc')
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
            <MultiSelect
              label="CPUs"
              leftIcon={<Cpu className="size-4" />}
              value={state.cpuIds}
              onChange={handleCpuChange}
              options={cpuOptions}
              placeholder={`All ${cpuOptions.length}`}
              maxDisplayed={1}
            />
            <MultiSelect
              label="GPUs"
              leftIcon={<HardDrive className="size-4" />}
              value={state.gpuIds}
              onChange={handleGpuChange}
              options={gpuOptions}
              placeholder={`All ${gpuOptions.length}`}
              maxDisplayed={1}
            />
            <MultiSelect
              label="Operating systems"
              leftIcon={<Laptop className="size-4" />}
              value={state.osList}
              onChange={handleOsChange}
              options={osOptions}
              placeholder={`All ${osOptions.length}`}
              maxDisplayed={1}
            />
            <MultiSelect
              label="Emulators"
              leftIcon={<Gamepad2 className="size-4" />}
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
          type="pc"
          total={facets.total}
          state={state}
          query={query}
          hasActiveFilters={hasActiveFilters}
          onClearFilters={handleClearFilters}
          onPageChange={props.onPageChange}
        >
          <GameReportsList
            type="pc"
            hardwareLabel="Hardware"
            reports={query.data?.items ?? []}
            hardwareOf={(report) => ({
              name: brandedName(report.cpu),
              details: [
                graphicsLabel(report.gpu),
                `${report.memorySize} GB RAM`,
                osName(PC_OS_LABELS[report.os], report.osVersion),
              ].join(', '),
            })}
            canEdit={props.canEdit}
          />
        </GameReportsResults>
      }
    />
  )
}
