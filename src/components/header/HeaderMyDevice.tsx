'use client'

import { Gamepad2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui'
import { getDeviceNames } from '@/features/reports/browse/client/hardware/device-names'
import { useMyDevices } from '@/features/reports/browse/client/hardware/useMyDevices'
import { MyDevicesDialog } from '@/features/reports/browse/client/my-devices/MyDevicesDialog'

export function HeaderMyDevice() {
  const [isOpen, setIsOpen] = useState(false)
  const myDevices = useMyDevices()
  const names = getDeviceNames(myDevices.devices)

  return (
    <>
      <Button
        variant="secondary"
        aria-label={names ? `My devices: ${names}` : 'Choose my device'}
        onClick={() => setIsOpen(true)}
        className="shrink-0 max-lg:hidden"
      >
        <Gamepad2 aria-hidden />
        <span className="max-w-40 truncate max-xl:hidden">
          {names ?? (myDevices.isPending ? 'My device' : 'Choose my device')}
        </span>
      </Button>
      <MyDevicesDialog myDevices={myDevices} open={isOpen} onClose={() => setIsOpen(false)} />
    </>
  )
}
