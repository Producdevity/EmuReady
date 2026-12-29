import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { List, ListRow } from '@/components/ui'
import { getDeviceNames } from '@/features/reports/browse/client/hardware/device-names'
import { MyDevicesDialog } from '@/features/reports/browse/client/my-devices/MyDevicesDialog'
import { useMyDevices } from '@/hooks/useMyDevices'

export function MenuMyDevice() {
  const [isOpen, setIsOpen] = useState(false)
  const myDevices = useMyDevices()
  const names = getDeviceNames(myDevices.devices)

  return (
    <>
      <List>
        <ListRow
          title={names ? 'My devices' : 'Choose your device'}
          detail={names}
          trailing={<ChevronRight aria-hidden className="size-5 text-soft" />}
          onClick={() => setIsOpen(true)}
        />
      </List>
      <MyDevicesDialog myDevices={myDevices} open={isOpen} onClose={() => setIsOpen(false)} />
    </>
  )
}
