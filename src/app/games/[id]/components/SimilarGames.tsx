'use client'

import Link from 'next/link'
import { Section } from '@/components/ui'
import { useGameFacets } from '@/features/reports/game-reports/client/useGameFacets'
import { wellRatedTitle } from '@/features/reports/ratings/client/well-rated-title'
import { WellRatedGames } from '@/features/reports/ratings/client/WellRatedGames'
import { useMyDevices } from '@/hooks/useMyDevices'
import { api } from '@/lib/api'

interface Props {
  gameId: string
  system: { id: string; name: string }
}

/** For a game without any report: games of the same system that run well on the viewer's device. */
export function SimilarGames(props: Props) {
  const { state, facets } = useGameFacets(props.gameId)
  const myDevices = useMyDevices()
  const deviceId = state.deviceIds[0] ?? myDevices.devices.at(0)?.id
  const isUntested = facets !== undefined && facets.handheld.total + facets.pc.total === 0

  const { data } = api.reportRatings.wellRatedGames.useQuery(
    { systemId: props.system.id, deviceId },
    { enabled: isUntested && !myDevices.isPending },
  )
  if (!data || data.games.length === 0) return null

  return (
    <Section
      title={wellRatedTitle(data, props.system.name)}
      actions={
        <Link
          href={`/games?systemIds=${props.system.id}`}
          className="relative touch-area font-semibold text-accent hover:underline"
        >
          View all games
        </Link>
      }
    >
      <WellRatedGames
        games={data.games}
        deviceId={deviceId}
        className="grid-cols-3 sm:grid-cols-5 md:grid-cols-7 desk:grid-cols-7 desk:gap-x-5.5"
      />
    </Section>
  )
}
