import { type ReactNode } from 'react'
import { GameCover } from '@/app/admin/components/GameCover'
import { Badge, ListRow, LocalizedDate } from '@/components/ui'
import { reportHref } from '@/data/report-kinds'
import { type ListingType } from '@/schemas/common'

interface Props {
  vote: {
    value: boolean
    createdAt: Date
    type: ListingType
    listingId: string
    nullifiedAt?: Date | null
    hardware: string
    emulator: string
    game: Parameters<typeof GameCover>[0]['game']
  }
  /** Stands in front of the date, such as whose report it is. */
  context?: ReactNode
}

export function VoteRow(props: Props) {
  const { vote } = props

  return (
    <ListRow
      href={reportHref(vote.type, vote.listingId)}
      title={vote.game.title}
      leading={<GameCover game={vote.game} />}
      detail={
        <>
          <span className="block">{`${vote.hardware}, ${vote.emulator}`}</span>
          {props.context && <span>{props.context}, </span>}
          <LocalizedDate date={vote.createdAt} format="dateTime" />
        </>
      }
      trailing={
        <>
          {vote.nullifiedAt && <Badge variant="warning">Not counted</Badge>}
          <span className="font-semibold">{vote.value ? 'Yes' : 'No'}</span>
        </>
      }
    />
  )
}
