'use client'

import Link from 'next/link'
import { useHomeDevice } from '@/app/home/useHomeDevice'
import { GameTile } from '@/components/games/GameTile'
import { EmptyState, Section } from '@/components/ui'
import { useReportRatings } from '@/features/reports/ratings/client/useReportRatings'
import { HomeGamesSkeleton } from './HomeGamesSkeleton'

const GAME_COUNT = 7

export function HomeGames() {
  const { device, isPending } = useHomeDevice()
  const ratings = useReportRatings(device ? { deviceIds: [device.id] } : {}, !isPending)
  const deviceName = device && `${device.brand.name} ${device.modelName}`

  if (ratings.isError) return null
  if (ratings.isPending) return <HomeGamesSkeleton />

  return (
    <Section
      title={deviceName ? `Run well on ${deviceName}` : 'Games that run well'}
      actions={
        <Link href="/games" className="font-semibold text-accent hover:underline">
          View all games
        </Link>
      }
    >
      {ratings.games.length > 0 ? (
        <ul className="grid grid-cols-3 gap-x-3.5 gap-y-6 sm:grid-cols-6 desk:grid-cols-7 desk:gap-x-5.5">
          {ratings.games.slice(0, GAME_COUNT).map((report) => (
            <li key={report.game.id} className="min-w-0 max-desk:nth-7:hidden">
              <GameTile game={report.game} rating={report.performance} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="No game has a Great or Perfect report on this device yet"
          className="py-8"
        />
      )}
    </Section>
  )
}
