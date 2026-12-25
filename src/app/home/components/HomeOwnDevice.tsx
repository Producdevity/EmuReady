import Link from 'next/link'
import { Button, SegmentedControl, Select } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { brandedName } from '@/utils/hardware-label'

const MAX_SEGMENTS = 3

type OwnDevice = RouterOutput['userPreferences']['get']['devicePreferences'][number]['device']

interface Props {
  device: Pick<OwnDevice, 'id' | 'modelName' | 'brand' | 'soc'>
  ownDevices: OwnDevice[]
  onChoose: (deviceId: string | null) => void
}

export function HomeOwnDevice(props: Props) {
  const { device, ownDevices, onChoose } = props

  return (
    <div>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="text-soft">
          {ownDevices.length > 1 ? `My devices, ${ownDevices.length}` : 'My device'}
        </span>
        <Link href="/profile?tab=devices" className="font-semibold text-accent hover:underline">
          Change
        </Link>
        <Button variant="link" className="h-auto p-0" onClick={() => onChoose(null)}>
          Another device
        </Button>
      </p>
      <h1 className="mt-1 text-hero text-balance wrap-anywhere">{brandedName(device)}</h1>
      {device.soc && <p className="mt-1 text-lg text-soft">{device.soc.name}</p>}
      {ownDevices.length > 1 && ownDevices.length <= MAX_SEGMENTS && (
        <SegmentedControl
          label="My devices"
          options={ownDevices.map((own) => ({ value: own.id, label: own.modelName }))}
          value={device.id}
          onChange={onChoose}
          className="mt-4 max-w-md"
        />
      )}
      {ownDevices.length > MAX_SEGMENTS && (
        <Select
          label="My devices"
          hideLabel
          options={ownDevices.map((own) => ({ value: own.id, label: brandedName(own) }))}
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
    </div>
  )
}
