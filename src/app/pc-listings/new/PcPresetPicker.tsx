'use client'

import { Button } from '@/components/ui'
import { PC_OS_LABELS } from '@/data/pc-os'
import { getCpuLabel } from '@/features/hardware/cpu/shared/cpu-format'
import { getGpuLabel } from '@/features/hardware/gpu/shared/gpu-format'
import { type RouterOutput } from '@/types/trpc'

export type PcPreset = RouterOutput['pcListings']['presets']['get'][number]

interface Props {
  presets: PcPreset[]
  selected: PcPreset | null
  onSelect: (preset: PcPreset) => void
  onClear: () => void
}

export function PcPresetPicker(props: Props) {
  if (props.presets.length === 0) return null

  return (
    <div className="mb-6 p-6 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Use PC Preset</h3>
        {props.selected && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={props.onClear}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            Clear & Use Custom
          </Button>
        )}
      </div>

      {props.selected ? (
        <SelectedPreset preset={props.selected} onChange={props.onClear} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {props.presets.map((preset) => (
            <Button
              key={preset.id}
              type="button"
              variant="outline"
              onClick={() => props.onSelect(preset)}
              className="p-4 h-auto text-left justify-start hover:bg-white dark:hover:bg-gray-800 hover:border-blue-300 dark:hover:border-blue-600 transition-colors"
            >
              <div className="w-full">
                <div className="font-medium text-gray-900 dark:text-white mb-2">{preset.name}</div>
                <div className="text-xs text-gray-600 dark:text-gray-400 space-y-1">
                  <div>{getCpuLabel(preset.cpu)}</div>
                  <div>{preset.gpu ? getGpuLabel(preset.gpu) : 'Integrated Graphics'}</div>
                  <div>
                    {preset.memorySize}GB • {PC_OS_LABELS[preset.os]}
                  </div>
                </div>
              </div>
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}

interface SelectedPresetProps {
  preset: PcPreset
  onChange: () => void
}

function SelectedPreset(props: SelectedPresetProps) {
  const specs = [
    { label: 'CPU', value: getCpuLabel(props.preset.cpu) },
    {
      label: 'GPU',
      value: props.preset.gpu ? getGpuLabel(props.preset.gpu) : 'Integrated Graphics',
    },
    { label: 'Memory', value: `${props.preset.memorySize}GB RAM` },
    { label: 'OS', value: `${PC_OS_LABELS[props.preset.os]} ${props.preset.osVersion}` },
  ]

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-medium text-gray-900 dark:text-white">{props.preset.name}</h4>
        <Button type="button" variant="outline" size="sm" onClick={props.onChange}>
          Change Preset
        </Button>
      </div>
      <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {specs.map((spec) => (
          <div key={spec.label} className="flex justify-between">
            <dt className="text-gray-600 dark:text-gray-400">{spec.label}:</dt>
            <dd className="font-medium text-gray-900 dark:text-white">{spec.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
