import { useState } from 'react'
import { type FoundGame, getAllDetails } from '@/app/games/new/found-game'
import { AdultContentField } from '@/components/games/AdultContentField'
import { Button, Card } from '@/components/ui'
import { CoverChoices } from './CoverChoices'
import { useScrolledIntoView } from './useScrolledIntoView'

interface Props {
  game: FoundGame
  isAdding: boolean
  onAdd: (choice: { coverUrl: string | null; isErotic: boolean }) => void
}

export function FoundGameDetails(props: Props) {
  const { game } = props
  const ref = useScrolledIntoView<HTMLElement>()
  const [coverUrl, setCoverUrl] = useState(game.coverUrl)
  const [isErotic, setIsErotic] = useState(game.isErotic)

  return (
    <section ref={ref} aria-label={game.title} className="scroll-m-4">
      <Card className="space-y-5">
        <div>
          <h2 className="text-section wrap-anywhere">{game.title}</h2>
          <p className="mt-1 text-soft">{getAllDetails(game)}</p>
        </div>
        {game.coverChoices.length > 0 && (
          <CoverChoices images={game.coverChoices} value={coverUrl} onChange={setCoverUrl} />
        )}
        {game.description && (
          <p className="max-h-48 overflow-y-auto text-soft">{game.description}</p>
        )}
        <AdultContentField checked={isErotic} onChange={setIsErotic} disabled={props.isAdding} />
        <Button
          size="lg"
          isFullWidth
          isLoading={props.isAdding}
          onClick={() => props.onAdd({ coverUrl, isErotic })}
        >
          Add game
        </Button>
      </Card>
    </section>
  )
}
