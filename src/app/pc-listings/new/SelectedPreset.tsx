'use client'

import { Button } from '@/components/ui'
import { PC_OS_LABELS } from '@/data/pc-os'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { type PcPreset } from './PcPresetPicker'

interface Props {
  preset: PcPreset
  onChange: () => void
}

export function SelectedPreset(props: Props) {
  const specs = [
    { label: 'CPU', value: brandedName(props.preset.cpu) },
    {
      label: 'GPU',
      value: graphicsLabel(props.preset.gpu),
    },
    { label: 'Memory', value: `${props.preset.memorySize}GB RAM` },
    { label: 'OS', value: `${PC_OS_LABELS[props.preset.os]} ${props.preset.osVersion}` },
  ]

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-medium text-gray-900 dark:text-white">{props.preset.name}</h4>
        <Button type="button" variant="secondary" size="sm" onClick={props.onChange}>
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
