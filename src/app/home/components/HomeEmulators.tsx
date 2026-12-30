'use client'

import Link from 'next/link'
import EmulatorReportLinks from '@/components/catalog/EmulatorReportLinks'
import { EmulatorTile } from '@/components/catalog/EmulatorTile'
import { EmptyState, LoadError, Section, Skeleton } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { emulatorHref } from '@/utils/catalog-address'

const gridClassName =
  'grid auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 desk:grid-cols-4 desk:gap-4'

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
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="@container">
              <Skeleton className="mb-13 h-23.5 rounded-list @min-[19rem]:mb-7 @max-[19rem]:pointer-coarse:mb-22 @min-[21rem]:h-19" />
            </div>
          ))}
        </div>
      ) : emulators.length > 0 ? (
        <ul className={gridClassName}>
          {emulators.map((emulator) => (
            <li key={emulator.id} className="flex flex-col">
              <EmulatorTile
                emulator={emulator}
                href={emulatorHref(emulator)}
                systems={emulator.systems}
                onClick={() =>
                  trackEvent('select_content', {
                    content_type: 'emulator',
                    item_id: emulator.id,
                    content_source: 'home_popular_emulators',
                  })
                }
              />
              <EmulatorReportLinks emulator={emulator} />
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
