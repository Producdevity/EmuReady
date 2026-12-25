'use client'

import { keepPreviousData } from '@tanstack/react-query'
import Link from 'next/link'
import { EmulatorLogo } from '@/components/icons'
import { Avatar, Badge, Button, Card, EmptyState, LoadError, Skeleton } from '@/components/ui'
import { RatingAnswer } from '@/features/reports/ratings/client/RatingAnswer'
import { RatingOverview } from '@/features/reports/ratings/client/RatingOverview'
import { useReportRatings } from '@/features/reports/ratings/client/useReportRatings'
import { WellRatedGames } from '@/features/reports/ratings/client/WellRatedGames'
import { api } from '@/lib/api'
import { TranslatableMarkdown } from '@/lib/dynamic-imports'
import { isRefusedTRPCError } from '@/lib/trpc-client-errors'
import { formatCountLabel } from '@/utils/text'
import { EmulatorLinks } from './EmulatorLinks'
import { EmulatorSettings } from './EmulatorSettings'

const GAME_COUNT = 5

interface Props {
  emulatorId: string
}

export function EmulatorDetail(props: Props) {
  const emulatorQuery = api.emulators.byId.useQuery(
    { id: props.emulatorId },
    { placeholderData: keepPreviousData },
  )
  const ratings = useReportRatings({ emulatorId: props.emulatorId })
  const { data: wellRated } = api.reportRatings.wellRatedGames.useQuery(
    { emulatorId: props.emulatorId, limit: GAME_COUNT },
    { placeholderData: keepPreviousData },
  )
  const { data: mostUsed } = api.reportRatings.emulatorSettings.useQuery(
    { emulatorId: props.emulatorId },
    { placeholderData: keepPreviousData },
  )
  const pcReportsQuery = api.pcListings.get.useQuery({
    emulatorIds: [props.emulatorId],
    limit: 1,
  })

  const emulator = emulatorQuery.data
  if (emulatorQuery.isError && !isRefusedTRPCError(emulatorQuery.error)) {
    return (
      <LoadError
        title="The emulator could not be loaded"
        error={emulatorQuery.error}
        onRetry={() => emulatorQuery.refetch()}
        isRetrying={emulatorQuery.isRefetching}
      />
    )
  }
  if (emulatorQuery.isError) return <EmptyState title="This emulator could not be found" />
  if (!emulator) return <Skeleton className="h-120 rounded-card" />

  const pcReportCount = pcReportsQuery.data?.pagination.total ?? 0
  const hasHandheldReports = ratings.total !== 0

  return (
    <Card>
      <div className="flex items-center gap-4">
        <EmulatorLogo name={emulator.name} logo={emulator.logo} size="lg" />
        <div className="min-w-0">
          <h2 className="text-section wrap-anywhere">{emulator.name}</h2>
          <p className="text-soft">{formatCountLabel('system', emulator.systems.length)}</p>
        </div>
      </div>

      <RatingOverview
        ratings={ratings}
        rows={8}
        dotsPerRow={4}
        className="mt-5 rounded-list bg-well px-4.5 pt-5 pb-4 shadow-sunken desk:px-7"
      />
      <RatingAnswer
        ratings={ratings}
        emptyText="No Handheld Reports for this emulator yet."
        className="mt-4"
      />

      <div className="mt-4.5 flex flex-wrap gap-3">
        {hasHandheldReports && (
          <>
            <Button asChild>
              <Link href={`/games?emulatorIds=${emulator.id}`}>View games</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href={`/listings?emulatorIds=${emulator.id}`}>Handheld Reports</Link>
            </Button>
          </>
        )}
        {pcReportCount > 0 && (
          <Button asChild variant="secondary">
            <Link href={`/pc-listings?emulatorIds=${emulator.id}`}>
              {`${pcReportCount.toLocaleString('en')} PC ${pcReportCount === 1 ? 'Report' : 'Reports'}`}
            </Link>
          </Button>
        )}
        {!hasHandheldReports && pcReportCount === 0 && (
          <Button asChild>
            <Link href="/listings/new">Add report</Link>
          </Button>
        )}
      </div>

      <EmulatorLinks emulator={emulator} />

      {wellRated && wellRated.games.length > 0 && (
        <section className="mt-7">
          <h3 className="mb-3.5 text-lg font-semibold">Games that run well</h3>
          <WellRatedGames
            games={wellRated.games}
            hasSystems
            className="grid-cols-3 sm:grid-cols-5"
          />
        </section>
      )}

      {mostUsed && <EmulatorSettings settings={mostUsed.settings} />}

      {emulator.description && (
        <section className="mt-7">
          <h3 className="mb-2.5 text-lg font-semibold">Description</h3>
          <TranslatableMarkdown content={emulator.description} />
        </section>
      )}

      {emulator.systems.length > 0 && (
        <section className="mt-7">
          <h3 className="mb-3 text-lg font-semibold">Systems</h3>
          <ul className="flex flex-wrap gap-2">
            {emulator.systems.map((system) => (
              <li key={system.id}>
                <Badge>{system.name}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      {emulator.verifiedDevelopers.length > 0 && (
        <section className="mt-7">
          <h3 className="mb-3 text-lg font-semibold">Verified developers</h3>
          <ul className="flex flex-wrap gap-x-6 gap-y-3">
            {emulator.verifiedDevelopers.map(({ id, user }) => (
              <li key={id}>
                <Link
                  href={`/users/${user.id}`}
                  className="flex min-h-11 items-center gap-2.5 font-semibold hover:text-accent"
                >
                  <Avatar name={user.name} src={user.profileImage} size="sm" />
                  {user.name ?? 'Anonymous developer'}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Card>
  )
}
