'use client'

import Link from 'next/link'
import { useHomeDevice } from '@/app/home/useHomeDevice'
import { EmptyState, Section } from '@/components/ui'
import { wellRatedTitle } from '@/features/reports/ratings/client/well-rated-title'
import { WellRatedGames } from '@/features/reports/ratings/client/WellRatedGames'
import { api } from '@/lib/api'
import { HomeGamesSkeleton } from './HomeGamesSkeleton'

export function HomeGames() {
  const { device, isPending } = useHomeDevice()
  const { data, isError } = api.reportRatings.wellRatedGames.useQuery(
    { deviceId: device?.id },
    { enabled: !isPending, placeholderData: (previous) => previous },
  )

  if (!data) return isError ? null : <HomeGamesSkeleton />

  return (
    <Section
      title={wellRatedTitle(data)}
      actions={
        <Link
          href={device ? `/games?deviceIds=${device.id}` : '/games'}
          className="font-semibold text-accent hover:underline"
        >
          View all games
        </Link>
      }
    >
      {data.games.length > 0 ? (
        <WellRatedGames
          games={data.games}
          hasSystems
          deviceId={device?.id}
          className="grid-cols-3 large-text:grid-cols-2 max-desk:[&>li:nth-child(7)]:hidden sm:grid-cols-6 desk:grid-cols-7 desk:gap-x-5.5"
        />
      ) : (
        <EmptyState title="No game has enough good reports yet" className="py-8" />
      )}
    </Section>
  )
}
