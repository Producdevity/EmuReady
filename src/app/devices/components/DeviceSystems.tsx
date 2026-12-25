import { List, ListRow } from '@/components/ui'
import { type DeviceSystems as Systems } from '@/features/reports/ratings/shared/report-ratings.schemas'
import { formatCountLabel } from '@/utils/text'

interface Props {
  title: string
  systems: Systems
  deviceId: string
}

export function DeviceSystems(props: Props) {
  if (props.systems.length === 0) return null

  return (
    <section className="mt-7">
      <h3 className="mb-3.5 text-lg font-semibold">{props.title}</h3>
      <List surface="flat">
        {props.systems.map((system) => (
          <ListRow
            key={system.id}
            href={`/games?deviceIds=${props.deviceId}&systemIds=${system.id}`}
            title={system.name}
            detail={`${system.good.toLocaleString('en')} of ${formatCountLabel('report', system.total)} Great or better`}
            trailing={
              system.bestEmulator && (
                <span className="max-w-1/2 text-right">
                  <span className="block text-sm text-soft">Best emulator</span>
                  <span className="block font-semibold">{system.bestEmulator.name}</span>
                </span>
              )
            }
          />
        ))}
      </List>
    </section>
  )
}
