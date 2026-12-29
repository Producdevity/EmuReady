import Link from 'next/link'
import { AddReportLinks } from '@/components/listings/AddReportLinks'
import { Button } from '@/components/ui'
import { AddGameResult } from './AddGameResult'

interface Props {
  gameId: string
  title: string
  isPublic: boolean
  onAddAnother: () => void
}

export function GameAdded(props: Props) {
  return (
    <AddGameResult
      title={`${props.title} was added`}
      detail={
        props.isPublic
          ? 'You can add a report now.'
          : 'A moderator checks it before other users see it. You can add a report now.'
      }
    >
      <AddReportLinks gameId={props.gameId} />
      <Button asChild variant="secondary">
        <Link href={`/games/${props.gameId}`}>View game</Link>
      </Button>
      <Button variant="secondary" onClick={props.onAddAnother}>
        Add another game
      </Button>
    </AddGameResult>
  )
}
