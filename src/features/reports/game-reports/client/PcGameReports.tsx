'use client'

import { Cpu, Gamepad2, HardDrive, Laptop, Rocket } from 'lucide-react'
import { useMemo } from 'react'
import { MultiSelect } from '@/components/ui'
import { type SelectOption } from '@/components/ui/form/combobox/types'
import { PC_OS_LABELS } from '@/data/pc-os'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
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
  performanceFacetOptions,
} from './game-report-options'
import { GameReportsResults } from './GameReportsResults'
import { GameReportsTable } from './GameReportsTable'
import { pcReportsInput, type GameReportsState } from './useGameReportsState'
import type { GameReportFacets } from '@/features/reports/game-reports/shared/game-report-list.schemas'

interface Props {
  gameId: string
  facets: GameReportFacets['pc']
  state: GameReportsState
  canEdit: boolean
  onPageChange: (page: number) => void
}

const PC_OS_VALUES = new Set<string>(Object.values(PcOs))

export function PcGameReports(props: Props) {
  const state = props.state
  const cpuOptions = useMemo(() => cpuFacetOptions(props.facets.cpus), [props.facets])
  const gpuOptions = useMemo(() => gpuFacetOptions(props.facets.gpus), [props.facets])
  const osOptions = useMemo(() => osFacetOptions(props.facets.os), [props.facets])
  const emulatorOptions = useMemo(
    () => emulatorFacetOptions(props.facets.emulators),
    [props.facets],
  )
  const performanceOptions = useMemo(
    () => performanceFacetOptions(props.facets.performance),
    [props.facets],
  )

  const hasActiveFilters =
    state.cpuIds.length > 0 ||
    state.gpuIds.length > 0 ||
    state.osList.length > 0 ||
    state.emulatorIds.length > 0 ||
    state.performanceIds.length > 0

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

  function handlePerformanceChange(values: string[]) {
    state.setFilter('performanceIds', values.map(Number))
    filterAnalytics.select('pc', 'performance', namesOf(performanceOptions, values))
  }

  function handleClearFilters() {
    state.clearFilters()
    filterAnalytics.clearAll('pc')
  }

  return (
    <GameReportsResults
      noun={REPORT_KINDS.pc.label}
      addHref={`/pc-listings/new?gameId=${props.gameId}`}
      total={props.facets.total}
      filterColumns={3}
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
            label="CPUs"
            leftIcon={<Cpu className="h-4 w-4" />}
            value={state.cpuIds}
            onChange={handleCpuChange}
            options={cpuOptions}
            placeholder="All CPUs"
            maxDisplayed={1}
          />
          <MultiSelect
            label="GPUs"
            leftIcon={<HardDrive className="h-4 w-4" />}
            value={state.gpuIds}
            onChange={handleGpuChange}
            options={gpuOptions}
            placeholder="All GPUs"
            maxDisplayed={1}
          />
          <MultiSelect
            label="Operating systems"
            leftIcon={<Laptop className="h-4 w-4" />}
            value={state.osList}
            onChange={handleOsChange}
            options={osOptions}
            placeholder="All operating systems"
            maxDisplayed={1}
          />
          <MultiSelect
            label="Emulators"
            leftIcon={<Gamepad2 className="h-4 w-4" />}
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
    >
      <GameReportsTable
        hardwareLabel="Hardware"
        reports={query.data?.items ?? []}
        hardwareOf={(report) => ({
          name: brandedName(report.cpu),
          details: [
            graphicsLabel(report.gpu),
            `${report.memorySize} GB RAM`,
            osName(PC_OS_LABELS[report.os], report.osVersion),
          ].join(' · '),
        })}
        detailHref={(id) => reportHref('pc', id)}
        editHref={props.canEdit ? (id) => `/admin/pc-listings/${id}/edit` : null}
      />
    </GameReportsResults>
  )
}
