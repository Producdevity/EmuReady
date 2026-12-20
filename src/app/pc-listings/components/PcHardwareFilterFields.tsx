'use client'

import { Cpu, HardDrive, MemoryStick, Monitor } from 'lucide-react'
import { type ChangeEvent } from 'react'
import { Input, MultiSelect } from '@/components/ui'
import { type SelectOption } from '@/components/ui/form/combobox/types'
import { PC_OS_OPTIONS } from '@/data/pc-os'
import CpuMultiSelect from '@/features/hardware/cpu/client/components/CpuMultiSelect'
import GpuMultiSelect from '@/features/hardware/gpu/client/components/GpuMultiSelect'

const OS_OPTIONS = PC_OS_OPTIONS.map((option) => ({ id: option.value, name: option.label }))

interface Props {
  cpuIds: string[]
  gpuIds: string[]
  osValues: string[]
  minMemory: number | null
  maxMemory: number | null
  onCpuChange: (values: string[], selectedOptions: SelectOption[]) => void
  onGpuChange: (values: string[], selectedOptions: SelectOption[]) => void
  onOsChange: (values: string[], selectedOptions: SelectOption[]) => void
  onMinMemoryChange: (value: number | null) => void
  onMaxMemoryChange: (value: number | null) => void
}

function memoryValue(event: ChangeEvent<HTMLInputElement>): number | null {
  return event.target.value === '' ? null : Number(event.target.value)
}

export default function PcHardwareFilterFields(props: Props) {
  return (
    <>
      <CpuMultiSelect
        label="CPUs"
        leftIcon={<Cpu className="w-5 h-5" />}
        value={props.cpuIds}
        onChange={props.onCpuChange}
        placeholder="All CPUs"
        maxDisplayed={1}
      />

      <GpuMultiSelect
        label="GPUs"
        leftIcon={<HardDrive className="w-5 h-5" />}
        value={props.gpuIds}
        onChange={props.onGpuChange}
        placeholder="All GPUs"
        maxDisplayed={1}
      />

      <MultiSelect
        label="Operating Systems"
        leftIcon={<Monitor className="w-5 h-5" />}
        value={props.osValues}
        onChange={props.onOsChange}
        options={OS_OPTIONS}
        placeholder="All operating systems"
        maxDisplayed={1}
      />

      <fieldset className="space-y-3">
        <legend className="mb-2 font-medium text-gray-700 dark:text-gray-300">Memory (GB)</legend>
        <Input
          leftIcon={<MemoryStick className="w-5 h-5" />}
          type="number"
          aria-label="Minimum memory (GB)"
          placeholder="Min memory"
          value={props.minMemory?.toString() ?? ''}
          onChange={(event: ChangeEvent<HTMLInputElement>) =>
            props.onMinMemoryChange(memoryValue(event))
          }
          min={1}
          max={128}
        />
        <Input
          leftIcon={<MemoryStick className="w-5 h-5" />}
          type="number"
          aria-label="Maximum memory (GB)"
          placeholder="Max memory"
          value={props.maxMemory?.toString() ?? ''}
          onChange={(event: ChangeEvent<HTMLInputElement>) =>
            props.onMaxMemoryChange(memoryValue(event))
          }
          min={1}
          max={128}
        />
      </fieldset>
    </>
  )
}
