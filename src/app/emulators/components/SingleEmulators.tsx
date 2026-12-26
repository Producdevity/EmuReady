import { type SystemRanking } from '@/app/emulators/emulator-ranking'
import { EmulatorTile } from '@/components/catalog/EmulatorTile'
import { Section } from '@/components/ui'
import { LeadEmulator } from './LeadEmulator'

interface Props {
  id: string
  /** Systems with exactly one emulator. */
  rankings: readonly SystemRanking[]
  /** Null for the results of all devices. */
  deviceName: string | null
}

export function SingleEmulators(props: Props) {
  const rated = props.rankings.filter((ranking) => ranking.ranked.length > 0)
  const unrated = props.rankings.filter((ranking) => ranking.ranked.length === 0)

  return (
    <Section
      id={props.id}
      title="Systems with one emulator"
      className="scroll-mt-16 desk:scroll-mt-2"
    >
      <ul className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 desk:gap-5 xl:grid-cols-3">
        {rated.map(({ system, anchor, ranked: [entry], isFromAllDevices }) => (
          <li key={system.id} id={anchor} className="scroll-mt-16 desk:scroll-mt-2">
            {entry && (
              <LeadEmulator
                entry={entry}
                systemName={system.name}
                note={props.deviceName && isFromAllDevices ? 'Results from all devices' : undefined}
              />
            )}
          </li>
        ))}
        {unrated.map(({ system, anchor, unrated: [emulator] }) => (
          <li key={system.id} id={anchor} className="scroll-mt-16 desk:scroll-mt-2">
            {emulator && (
              <EmulatorTile
                emulator={emulator}
                href={`/emulators/${emulator.address}`}
                systems={[system.name]}
                reportCount={0}
              />
            )}
          </li>
        ))}
      </ul>
    </Section>
  )
}
