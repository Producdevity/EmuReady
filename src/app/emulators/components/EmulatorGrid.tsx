import { type EmulatorList, type ListedEmulator } from '@/app/emulators/emulator-ranking'
import EmulatorReportLinks from '@/components/catalog/EmulatorReportLinks'
import { EmulatorTile } from '@/components/catalog/EmulatorTile'

interface Props {
  systems: EmulatorList['systems']
  emulators: readonly ListedEmulator[]
}

export function EmulatorGrid(props: Props) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 desk:grid-cols-3 desk:gap-4 xl:grid-cols-4">
      {props.emulators.map((emulator) => (
        <li key={emulator.id} className="flex flex-col">
          <EmulatorTile
            emulator={emulator}
            href={`/emulators/${emulator.address}`}
            systems={props.systems
              .filter((system) => emulator.systemIds.includes(system.id))
              .map((system) => system.name)}
            reportCount={emulator.reportCount}
          />
          <EmulatorReportLinks emulator={emulator} />
        </li>
      ))}
    </ul>
  )
}
