import Link from 'next/link'
import { useState } from 'react'
import { type HomeDevice } from '@/app/home/useHomeDevice'
import { Button, SegmentedControl, Select } from '@/components/ui'
import { MyDevicesDialog } from '@/features/reports/browse/client/my-devices/MyDevicesDialog'
import { type MyDevices } from '@/hooks/useMyDevices'

const MAX_SEGMENTS = 2

interface Props {
  device: HomeDevice
  myDevices: MyDevices
  onChoose: (deviceId: string | null) => void
}

export function HomeOwnDevice(props: Props) {
  const { device, myDevices, onChoose } = props
  const [isEditing, setIsEditing] = useState(false)
  const options = myDevices.devices.map((own) => ({ value: own.id, label: own.name }))

  return (
    <div>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="text-soft">
          {options.length > 1 ? `My devices, ${options.length}` : 'My device'}
        </span>
        <Button variant="link" className="h-auto p-0" onClick={() => setIsEditing(true)}>
          Change
        </Button>
        <Button variant="link" className="h-auto p-0" onClick={() => onChoose(null)}>
          Another device
        </Button>
      </p>
      <h1 className="mt-1 text-hero text-balance wrap-anywhere">{device.name}</h1>
      <p className="mt-1 min-h-7 text-lg text-soft">{device.chip}</p>
      {options.length > 1 && options.length <= MAX_SEGMENTS && (
        <SegmentedControl
          label="My devices"
          options={options}
          value={device.id}
          onChange={onChoose}
          className="mt-4 max-w-md"
        />
      )}
      {options.length > MAX_SEGMENTS && (
        <Select
          label="My devices"
          hideLabel
          options={options}
          value={device.id}
          onChange={onChoose}
          className="mt-4 max-w-md"
        />
      )}
      <div className="mt-4.5 flex flex-wrap gap-3">
        <Button asChild>
          <Link href={`/games?deviceIds=${device.id}`}>View games</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href={`/listings?deviceIds=${device.id}`}>View reports</Link>
        </Button>
      </div>
      <MyDevicesDialog myDevices={myDevices} open={isEditing} onClose={() => setIsEditing(false)} />
    </div>
  )
}
