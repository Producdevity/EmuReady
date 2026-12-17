'use client'

import { Cpu, MonitorSmartphone, Settings2 } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { type SelectOption } from '@/components/ui/form/combobox/types'
import DeviceMultiSelect from '@/features/hardware/device/client/components/DeviceMultiSelect'
import SocMultiSelect from '@/features/hardware/soc/client/components/SocMultiSelect'

interface Props {
  deviceIds: string[]
  socIds: string[]
  onDeviceChange: (values: string[], selectedOptions: SelectOption[]) => void
  onSocChange: (values: string[], selectedOptions: SelectOption[]) => void
}

export default function HandheldHardwareFilterFields(props: Props) {
  return (
    <>
      <DeviceMultiSelect
        label="Devices"
        leftIcon={<MonitorSmartphone className="w-5 h-5" />}
        value={props.deviceIds}
        onChange={props.onDeviceChange}
        placeholder="All devices"
        maxDisplayed={1}
      />

      <SocMultiSelect
        label="SoCs"
        leftIcon={<Cpu className="w-5 h-5" />}
        value={props.socIds}
        onChange={props.onSocChange}
        placeholder="All SoCs"
        maxDisplayed={1}
      />

      <Button
        asChild
        variant="link"
        size="sm"
        className="h-auto min-h-11 justify-start px-0 whitespace-normal lg:min-h-0"
      >
        <Link href="/profile?tab=devices">
          <Settings2 className="h-4 w-4" />
          Save preferred devices and SoCs
        </Link>
      </Button>
    </>
  )
}
