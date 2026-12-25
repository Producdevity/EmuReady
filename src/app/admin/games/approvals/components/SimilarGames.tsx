import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { type ReviewedGame } from '@/app/admin/components/queue'
import { List } from '@/components/ui'
import { api } from '@/lib/api'
import { formatCountLabel } from '@/utils/text'

const SHOWN_GAMES = 5

interface Props {
  game: ReviewedGame
}

/** Approved games of the same system that may be the same game. */
export function SimilarGames(props: Props) {
  const { id, title, system } = props.game
  const { data } = api.games.matchTitles.useQuery({ entries: [{ title, systemId: system.id }] })
  const games = data?.matches[0]?.candidates.filter((game) => game.id !== id).slice(0, SHOWN_GAMES)
  if (!games || games.length === 0) return null

  return (
    <section className="mt-4.5">
      <h3 className="mb-1.5 font-semibold">Games with a similar title</h3>
      <List surface="flat" aria-label="Games with a similar title">
        {games.map((game) => (
          <li key={game.id}>
            <Link
              href={`/games/${game.id}`}
              target="_blank"
              className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-accent/5"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-semibold wrap-anywhere">{game.title}</span>
                <span className="block text-sm text-soft">
                  {`${system.name}, ${formatCountLabel('Handheld Report', game.handheldReportCount)}`}
                </span>
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-soft" />
            </Link>
          </li>
        ))}
      </List>
    </section>
  )
}
