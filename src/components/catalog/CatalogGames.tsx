import Link from 'next/link'
import { useState } from 'react'
import { Section, SegmentedControl } from '@/components/ui'
import { wellRatedTitle } from '@/features/reports/ratings/client/well-rated-title'
import { WellRatedGames } from '@/features/reports/ratings/client/WellRatedGames'
import { type RouterOutput } from '@/types/trpc'

type RatedGames = RouterOutput['reportRatings']['wellRatedGames']

const OUTCOMES = [
  { value: 'well', label: 'Run well' },
  { value: 'problems', label: 'With problems' },
] as const

/** For one row on a wide screen. */
export const CATALOG_GAME_COUNT = 7

interface Props {
  wellRated: RatedGames | undefined
  withProblems: RatedGames | undefined
  /** Whose results the page shows. Other games come from the chip or from all devices. */
  scope: RatedGames['scope']
  /** Opens the games with this device filtered. */
  deviceId?: string
  allGamesHref: string
}

/** The games that run well, and those with problems, with an emulator or on a device. */
export function CatalogGames(props: Props) {
  const [chosen, setChosen] = useState<(typeof OUTCOMES)[number]['value']>('well')
  const hasWellRated = (props.wellRated?.games.length ?? 0) > 0
  const hasProblems = (props.withProblems?.games.length ?? 0) > 0
  if (!hasWellRated && !hasProblems) return null

  const outcome = hasWellRated && hasProblems ? chosen : hasWellRated ? 'well' : 'problems'
  const answer = outcome === 'well' ? props.wellRated : props.withProblems
  const games = answer?.games ?? []

  return (
    <Section
      title={getTitle()}
      actions={
        answer?.scope === props.scope && (
          <Link
            href={props.allGamesHref}
            className="relative touch-area font-semibold text-accent hover:underline"
          >
            View all games
          </Link>
        )
      }
    >
      {hasWellRated && hasProblems && (
        <SegmentedControl
          label="Games"
          options={OUTCOMES}
          value={outcome}
          onChange={setChosen}
          className="mb-4.5"
        />
      )}
      <WellRatedGames
        games={games}
        hasSystems
        deviceId={props.deviceId}
        className="grid-cols-3 large-text:grid-cols-2 max-sm:*:nth-[n+7]:hidden sm:grid-cols-4 desk:grid-cols-7"
      />
    </Section>
  )

  function getTitle() {
    if (outcome === 'well' && answer?.scope !== props.scope) return wellRatedTitle(answer)
    if (hasWellRated && hasProblems) return 'Games'
    return outcome === 'well' ? 'Games that run well' : 'Games with problems'
  }
}
