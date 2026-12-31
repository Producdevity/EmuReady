'use client'

import Link from 'next/link'
import { EmptyState, LoadError, Section, Skeleton } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { HomeEmulatorTile } from './HomeEmulatorTile'

const EMULATOR_COUNT = 8
const gridClassName =
  'grid auto-rows-fr grid-cols-2 gap-3 large-text:grid-cols-1 sm:grid-cols-4 desk:gap-4 xl:grid-cols-8'

export function HomeEmulators() {
  const statisticsQuery = api.listings.statistics.useQuery()
  const emulatorsQuery = api.emulators.trending.useQuery()
  const emulators = emulatorsQuery.data ?? []
  const emulatorCount = statisticsQuery.data?.emulators.toLocaleString('en')

  return (
    <Section
      title="Emulators with the most reports"
      actions={
        <Link
          href="/emulators"
          onClick={() =>
            trackEvent('navigation_click', {
              menu_item: 'View All Emulators',
              nav_location: 'home_popular_emulators',
            })
          }
          className="font-semibold text-accent hover:underline"
        >
          {emulatorCount ? `View all ${emulatorCount} emulators` : 'View all emulators'}
        </Link>
      }
    >
      {emulatorsQuery.isPending ? (
        <div className={gridClassName}>
          {Array.from({ length: EMULATOR_COUNT }, (_, index) => (
            <Skeleton key={index} className="h-48 rounded-list" />
          ))}
        </div>
      ) : emulators.length > 0 ? (
        <ul className={gridClassName}>
          {emulators.map((emulator) => (
            <li key={emulator.id}>
              <HomeEmulatorTile emulator={emulator} />
            </li>
          ))}
        </ul>
      ) : emulatorsQuery.isError ? (
        <LoadError
          title="The emulators could not be loaded"
          error={emulatorsQuery.error}
          onRetry={() => emulatorsQuery.refetch()}
          isRetrying={emulatorsQuery.isRefetching}
          className="py-8"
        />
      ) : (
        <EmptyState title="No emulator has reports yet" className="py-8" />
      )}
    </Section>
  )
}
