'use client'

import { useController, useFormContext } from 'react-hook-form'
import { PcSystemFields } from '@/app/pc-listings/components/PcSystemFields'
import { Autocomplete, Field, getFieldControlProps } from '@/components/ui'
import { type SelectOption } from '@/components/ui/form/combobox/types'
import { useCpuOptions } from '@/features/hardware/cpu/client/hooks/useCpuOptions'
import { useGpuOptions } from '@/features/hardware/gpu/client/hooks/useGpuOptions'
import { HardwareRequestLink } from '@/features/hardware/requests/client/HardwareRequestLink'
import { type ReportFormValues } from '@/features/reports/create/shared/report-create-form.schemas'

export interface PcParts {
  cpu: SelectOption | null
  gpu: SelectOption | null
}

interface Props {
  parts: PcParts
  onChange: (parts: Partial<PcParts>) => void
}

export function PcHardwareFields(props: Props) {
  const { control } = useFormContext<ReportFormValues>()
  const cpu = useController({ control, name: 'cpuId' })
  const gpu = useController({ control, name: 'gpuId' })
  const memorySize = useController({ control, name: 'memorySize' })
  const os = useController({ control, name: 'os' })
  const osVersion = useController({ control, name: 'osVersion' })
  const cpuOptions = useCpuOptions()
  const gpuOptions = useGpuOptions()

  const cpuField = {
    id: 'cpuId',
    error: cpu.fieldState.error?.message,
    hint: <HardwareRequestLink hardwareType="CPU" />,
  }
  const gpuField = {
    id: 'gpuId',
    error: gpu.fieldState.error?.message,
    hint: (
      <>
        Leave empty for integrated graphics. <HardwareRequestLink hardwareType="GPU" />
      </>
    ),
  }

  return (
    <>
      <Field {...cpuField} label="Processor">
        <Autocomplete
          {...getFieldControlProps({ ...cpuField, isRequired: true })}
          aria-label="Processor"
          ref={cpu.field.ref}
          value={cpu.field.value}
          selectedOption={props.parts.cpu}
          onChange={(value, option) => {
            cpu.field.onChange(value ?? '')
            props.onChange({ cpu: option })
          }}
          onBlur={cpu.field.onBlur}
          options={cpuOptions}
          placeholder="Choose a processor"
          searchPlaceholder="Search processors"
        />
      </Field>
      <Field {...gpuField} label="Graphics card">
        <Autocomplete
          {...getFieldControlProps(gpuField)}
          aria-label="Graphics card"
          ref={gpu.field.ref}
          value={gpu.field.value}
          selectedOption={props.parts.gpu}
          onChange={(value, option) => {
            gpu.field.onChange(value)
            props.onChange({ gpu: option })
          }}
          onBlur={gpu.field.onBlur}
          options={gpuOptions}
          placeholder="Integrated graphics"
          searchPlaceholder="Search graphics cards"
        />
      </Field>
      <PcSystemFields memorySize={memorySize} os={os} osVersion={osVersion} />
    </>
  )
}
