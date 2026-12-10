'use client'

import { Cpu, MonitorSmartphone } from 'lucide-react'
import { type Ref } from 'react'
import { Autocomplete } from '@/components/ui'
import {
  type DeviceChoice,
  toDeviceOption,
  useDeviceOptions,
} from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { useLastUsedDevice } from '@/hooks/useLastUsedDevice'
import LastUsedDeviceSelector from './LastUsedDeviceSelector'
import { getSelectorFieldProps, SelectorField } from './SelectorField'

interface Props {
  device: DeviceChoice | null
  onChange: (device: DeviceChoice | null) => void
  errorMessage?: string
  ref?: Ref<HTMLButtonElement>
}

export function DeviceSelector({ ref, ...props }: Props) {
  const options = useDeviceOptions()
  const { lastUsedDevice, setLastUsedDevice, isLoading } = useLastUsedDevice()
  const field = { id: 'report-device', label: 'Device', errorMessage: props.errorMessage }
  const selected = props.device ? toDeviceOption(props.device) : null

  return (
    <SelectorField
      {...field}
      selected={
        selected && {
          leftContent: (
            <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-blue-100 to-cyan-100 dark:from-blue-900/30 dark:to-cyan-900/30 flex items-center justify-center">
              <MonitorSmartphone className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            </div>
          ),
          title: selected.name,
          subtitle: selected.description && (
            <span className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              {selected.description}
            </span>
          ),
          onClear: () => props.onChange(null),
        }
      }
    >
      <Autocomplete
        {...getSelectorFieldProps(field)}
        value={null}
        onChange={(_, option) => {
          if (!option) return
          props.onChange(option.device)
          setLastUsedDevice(option.device)
        }}
        options={options}
        ref={ref}
        leftIcon={<MonitorSmartphone className="w-5 h-5" />}
        placeholder="Search for a device..."
        searchPlaceholder="Search for a device..."
      />
      <LastUsedDeviceSelector
        lastUsedDevice={lastUsedDevice}
        onSelectLastUsedDevice={() => props.onChange(lastUsedDevice)}
        isLoading={isLoading}
      />
    </SelectorField>
  )
}
