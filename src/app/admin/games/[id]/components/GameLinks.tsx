import { ChevronRight, ExternalLink, Plus } from 'lucide-react'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { IconTile, List, ListRow } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { addReportHref } from '@/features/reports/game-reports/client/add-report-href'
import { ListingType } from '@/schemas/common'
import { type RouterOutput } from '@/types/trpc'

interface Props {
  game: Pick<RouterOutput['games']['byId'], 'id' | 'system'>
}

export function GameLinks(props: Props) {
  const { id, system } = props.game
  const chevron = <ChevronRight aria-hidden className="size-5 text-soft" />

  return (
    <>
      <List>
        <ListRow
          title="Public page"
          leading={<IconTile icon={ExternalLink} />}
          trailing={chevron}
          href={`/games/${id}`}
        />
        {ListingType.options.map((type) => (
          <ListRow
            key={type}
            title={`Add ${REPORT_KINDS[type].label}`}
            leading={<IconTile icon={Plus} />}
            trailing={chevron}
            href={addReportHref(type, id)}
          />
        ))}
      </List>
      <h2 className="mt-7 mb-3 text-section">{`Emulators for ${system.name}`}</h2>
      {system.emulators.length > 0 ? (
        <List surface="flat">
          {system.emulators.map((emulator) => (
            <ListRow
              key={emulator.id}
              title={emulator.name}
              trailing={chevron}
              href={`${ADMIN_ROUTES.EMULATORS}/${emulator.id}`}
            />
          ))}
        </List>
      ) : (
        <p className="text-soft">No emulator supports this system yet.</p>
      )}
    </>
  )
}
