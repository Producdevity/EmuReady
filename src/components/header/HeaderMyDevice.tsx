'use client'

import { Gamepad2 } from 'lucide-react'
import { useState } from 'react'
import { Button, StableLabel } from '@/components/ui'
import { getDeviceNames } from '@/features/reports/browse/client/hardware/device-names'
import { MyDevicesDialog } from '@/features/reports/browse/client/my-devices/MyDevicesDialog'
import { useMyDevices } from '@/hooks/useMyDevices'

export function HeaderMyDevice() {
  const [isOpen, setIsOpen] = useState(false)
  const myDevices = useMyDevices()
  const names = getDeviceNames(myDevices.devices)

  return (
    <>
      <Button
        variant="secondary"
        aria-label={names ? `My devices: ${names}` : 'Choose your device'}
        onClick={() => setIsOpen(true)}
        className="shrink-0 max-desk:hidden"
      >
        <Gamepad2 aria-hidden />
        <span className="max-w-40 truncate max-xl:hidden">
          {names ?? (
            <StableLabel
              label={myDevices.isPending ? 'My device' : 'Choose your device'}
              labels={['My device', 'Choose your device']}
            />
          )}
        </span>
      </Button>
      <MyDevicesDialog myDevices={myDevices} open={isOpen} onClose={() => setIsOpen(false)} />
    </>
  )
}
