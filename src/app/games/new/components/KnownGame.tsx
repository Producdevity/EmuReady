import { Plus } from 'lucide-react'
import Link from 'next/link'
import { type FoundGame, getAllDetails } from '@/app/games/new/found-game'
import { Button, Card } from '@/components/ui'
import { KnownGameNote } from './KnownGameNote'
import { useScrolledIntoView } from './useScrolledIntoView'

interface Props {
  gameId: string
  game: FoundGame
}

export function KnownGame(props: Props) {
  const ref = useScrolledIntoView<HTMLElement>()

  return (
    <section ref={ref} aria-label={props.game.title} className="scroll-m-4">
      <Card className="space-y-4">
        <div>
          <h2 className="text-section wrap-anywhere">{props.game.title}</h2>
          <p className="mt-1 text-soft">{getAllDetails(props.game)}</p>
        </div>
        <KnownGameNote gameId={props.gameId} />
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href={`/games/${props.gameId}`}>View game</Link>
          </Button>
          <Button asChild variant="secondary" icon={Plus}>
            <Link href={`/listings/new?gameId=${props.gameId}`}>Add report</Link>
          </Button>
        </div>
      </Card>
    </section>
  )
}
