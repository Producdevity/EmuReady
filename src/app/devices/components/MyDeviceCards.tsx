import { useState } from 'react'
import { Button, Section } from '@/components/ui'
import { MyDevicesDialog } from '@/features/reports/browse/client/my-devices/MyDevicesDialog'
import { MyDevicesError } from '@/features/reports/browse/client/my-devices/MyDevicesError'
import { type MyDevices } from '@/hooks/useMyDevices'
import { MyDeviceCard } from './MyDeviceCard'

interface Props {
  myDevices: MyDevices
}

export function MyDeviceCards(props: Props) {
  const { devices } = props.myDevices
  const [isChoosing, setIsChoosing] = useState(false)

  if (props.myDevices.loadError) return <MyDevicesError myDevices={props.myDevices} />

  return (
    <>
      {devices.length === 0 ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-card bg-well px-4.5 py-4.5 shadow-sunken desk:px-7 desk:py-5.5">
          <div className="min-w-0 flex-[1_1_18rem]">
            <h2 className="text-lg font-semibold">Choose your device</h2>
            <p className="text-soft">Games and emulators then show the results on your device.</p>
          </div>
          <Button onClick={() => setIsChoosing(true)}>Choose device</Button>
        </div>
      ) : (
        <Section
          title={devices.length === 1 ? 'Your device' : 'Your devices'}
          actions={
            <Button
              variant="link"
              aria-label="Edit your devices"
              onClick={() => setIsChoosing(true)}
              className="-my-2 px-0"
            >
              Edit
            </Button>
          }
        >
          <ul className="grid grid-cols-1 gap-3">
            {devices.map((device) => (
              <li key={device.id}>
                <MyDeviceCard device={device} />
              </li>
            ))}
          </ul>
        </Section>
      )}
      <MyDevicesDialog
        myDevices={props.myDevices}
        open={isChoosing}
        onClose={() => setIsChoosing(false)}
      />
    </>
  )
}
