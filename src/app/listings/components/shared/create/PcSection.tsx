'use client'

import { useFormContext, useWatch } from 'react-hook-form'
import {
  PcHardwareFields,
  type PcParts,
} from '@/app/listings/components/shared/fields/PcHardwareFields'
import { PcPresetField } from '@/app/listings/components/shared/fields/PcPresetField'
import { toCpuOption } from '@/features/hardware/cpu/client/hooks/useCpuOptions'
import { toGpuOption } from '@/features/hardware/gpu/client/hooks/useGpuOptions'
import { type ReportFormValues } from '@/features/reports/create/shared/report-create-form.schemas'
import { api } from '@/lib/api'
import { DEFAULT_PC_HARDWARE, isSameHardware } from './pc-hardware'

interface Props {
  parts: PcParts
  onChange: (parts: PcParts) => void
}

export function PcSection(props: Props) {
  const form = useFormContext<ReportFormValues>()
  const [cpuId, gpuId, memorySize, os, osVersion] = useWatch({
    control: form.control,
    name: ['cpuId', 'gpuId', 'memorySize', 'os', 'osVersion'],
  })
  const presets = api.pcListings.presets.get.useQuery({}).data ?? []
  const current = { cpuId, gpuId, memorySize, os, osVersion }
  const selected = presets.find((preset) => isSameHardware(preset, current))

  function fillInPreset(presetId: string) {
    const preset = presets.find((candidate) => candidate.id === presetId)
    const hardware = preset ?? DEFAULT_PC_HARDWARE
    const options = { shouldValidate: form.formState.isSubmitted }
    form.setValue('cpuId', hardware.cpuId, options)
    form.setValue('gpuId', hardware.gpuId, options)
    form.setValue('memorySize', hardware.memorySize, options)
    form.setValue('os', hardware.os, options)
    form.setValue('osVersion', hardware.osVersion, options)
    props.onChange({
      cpu: preset ? toCpuOption(preset.cpu) : null,
      gpu: preset?.gpu ? toGpuOption(preset.gpu) : null,
    })
  }

  return (
    <>
      {presets.length > 0 && (
        <PcPresetField presets={presets} selectedId={selected?.id} onChange={fillInPreset} />
      )}
      <PcHardwareFields
        parts={props.parts}
        onChange={(parts) => props.onChange({ ...props.parts, ...parts })}
      />
    </>
  )
}
