import Link from 'next/link'
import { systemAnchor } from '@/app/emulators/emulator-ranking'
import { RatedList } from '@/components/catalog/RatedList'
import { RatedRow } from '@/components/catalog/RatedRow'
import { EmulatorLogo } from '@/components/icons'
import { Section } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  alternatives: RouterOutput['hardwareResults']['emulator']['alternatives'][number]
  emulatorId: string
  /** Null for the results of all devices. */
  device: { name: string } | null
}

/** The emulators for one system, with the one of the page in its place. */
export function EmulatorAlternatives(props: Props) {
  const { system, emulatorCount, onDevice, allDevices } = props.alternatives
  const isFromDevice = props.device !== null && onDevice.length > 0
  const entries = isFromDevice ? onDevice : allDevices

  return (
    <Section
      title={`Emulators for ${system.name}`}
      actions={
        emulatorCount > entries.length && (
          <Link
            href={`/emulators#${systemAnchor(system.name)}`}
            aria-label={`View all ${emulatorCount} emulators for ${system.name}`}
            className="relative touch-area font-semibold text-accent hover:underline"
          >
            {`View all ${emulatorCount}`}
          </Link>
        )
      }
    >
      {props.device && (
        <p className="-mt-3 mb-4 text-soft">
          {isFromDevice
            ? `Results from ${props.device.name}`
            : `No reports on ${props.device.name}. Results from all devices.`}
        </p>
      )}
      <RatedList>
        {entries.map(({ emulator, place, ratings }) => (
          <RatedRow
            key={emulator.id}
            itemId={emulator.id}
            href={`/emulators/${emulator.address}`}
            place={place}
            leading={<EmulatorLogo name={emulator.name} logo={emulator.logo} />}
            title={emulator.name}
            ratings={ratings}
            isCurrent={emulator.id === props.emulatorId}
          />
        ))}
      </RatedList>
    </Section>
  )
}
