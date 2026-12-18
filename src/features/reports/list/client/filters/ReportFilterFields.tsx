'use client'

import { Gamepad, Joystick, Rocket } from 'lucide-react'
import { type ReactNode } from 'react'
import { MultiSelect } from '@/components/ui'
import { emulatorOptions, performanceOptions, systemOptions } from '@/utils/options'
import { type FilterOption, type PerformanceOption } from './report-filters.types'
import { ReportSearchBar } from './ReportSearchBar'

interface Props {
  searchTerm: string
  searchPlaceholder: string
  onSearchChange: (value: string) => void
  systemIds: string[]
  systems: FilterOption[]
  onSystemChange: (values: string[]) => void
  hardware: ReactNode
  emulatorIds: string[]
  emulators: FilterOption[]
  onEmulatorChange: (values: string[]) => void
  performanceIds: number[]
  performanceScales: PerformanceOption[]
  onPerformanceChange: (values: string[]) => void
}

export function ReportFilterFields(props: Props) {
  return (
    <div className="relative z-20 space-y-6">
      <div>
        <p className="mb-2 font-medium text-gray-700 dark:text-gray-300">Search</p>
        <ReportSearchBar
          value={props.searchTerm}
          onChange={props.onSearchChange}
          placeholder={props.searchPlaceholder}
        />
      </div>

      <MultiSelect
        label="Systems"
        leftIcon={<Joystick className="w-5 h-5" />}
        value={props.systemIds}
        onChange={props.onSystemChange}
        options={systemOptions(props.systems)}
        color="blue"
        placeholder="All systems"
        maxDisplayed={1}
      />

      {props.hardware}

      <MultiSelect
        label="Emulators"
        leftIcon={<Gamepad className="w-5 h-5" />}
        value={props.emulatorIds}
        onChange={props.onEmulatorChange}
        options={emulatorOptions(props.emulators)}
        color="orange"
        placeholder="All emulators"
        maxDisplayed={1}
      />

      <MultiSelect
        label="Performance"
        leftIcon={<Rocket className="w-5 h-5" />}
        value={props.performanceIds.map(String)}
        onChange={props.onPerformanceChange}
        options={performanceOptions(props.performanceScales)}
        color="red"
        placeholder="All performance levels"
        maxDisplayed={1}
      />
    </div>
  )
}
