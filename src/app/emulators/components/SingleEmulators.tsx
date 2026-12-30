import { type SystemRanking } from '@/app/emulators/emulator-ranking'
import { EmulatorTile } from '@/components/catalog/EmulatorTile'
import { Section } from '@/components/ui'
import { cn } from '@/lib/utils'
import { LeadEmulator } from './LeadEmulator'

const gridClassName = 'grid grid-cols-1 gap-3 sm:grid-cols-2 desk:gap-5 xl:grid-cols-3'

interface Props {
  id: string
  rankings: readonly SystemRanking[]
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
      {rated.length > 0 && (
        <ul className={cn(gridClassName, 'items-start')}>
          {rated.map(({ system, anchor, ranked: [entry], isFromAllDevices }) => (
            <li key={system.id} id={anchor} className="scroll-mt-16 desk:scroll-mt-2">
              {entry && (
                <LeadEmulator
                  entry={entry}
                  systemName={system.name}
                  note={
                    props.deviceName && isFromAllDevices ? 'Results from all devices' : undefined
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {unrated.length > 0 && (
        <ul className={cn(gridClassName, 'auto-rows-fr', rated.length > 0 && 'mt-3 desk:mt-5')}>
          {unrated.map(({ system, anchor, unrated: [emulator] }) => (
            <li key={system.id} id={anchor} className="flex scroll-mt-16 flex-col desk:scroll-mt-2">
              {emulator && (
                <EmulatorTile
                  emulator={emulator}
                  href={`/emulators/${emulator.address}`}
                  systems={[system.name]}
                  note="No reports"
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
