import Link from 'next/link'
import { DeviceCard } from '@/components/catalog/DeviceCard'
import { Section } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'

type Results = RouterOutput['hardwareResults']['device']

interface Props {
  chip: NonNullable<Results['chip']>
  devices: Results['sameChipDevices']
}

export function SameChipDevices(props: Props) {
  const { chip, devices } = props
  if (devices.length === 0) return null

  return (
    <Section
      title="Devices with the same chip"
      actions={
        <Link
          href={`/devices?chip=${chip.address}`}
          aria-label={`View all ${chip.deviceCount} devices with ${chip.name}`}
          className="relative touch-area font-semibold text-accent hover:underline"
        >
          {`View all ${chip.deviceCount}`}
        </Link>
      }
    >
      <ul className="grid grid-cols-1 gap-3 sm:auto-rows-fr sm:grid-cols-2 desk:grid-cols-3 desk:gap-4">
        {devices.map((device) => (
          <li key={device.id} className="max-sm:nth-[n+5]:hidden">
            <DeviceCard device={device} />
          </li>
        ))}
      </ul>
    </Section>
  )
}
