'use client'

import Link from 'next/link'
import { EmulatorLogo } from '@/components/icons'
import { EmptyState, LoadError, Section, Skeleton } from '@/components/ui'
import { keySurfaceClassName, pressMotionClassName } from '@/components/ui/key-surface'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { getSystemsLabel } from '@/utils/systems-label'

const gridClassName = 'grid grid-cols-1 gap-3 sm:grid-cols-2 desk:grid-cols-4 desk:gap-4'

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
            <Skeleton key={index} className="h-19 rounded-list" />
          ))}
        </div>
      ) : emulators.length > 0 ? (
        <ul className={gridClassName}>
          {emulators.map((emulator) => (
            <li key={emulator.id}>
              <Link
                href={`/emulators?emulatorId=${emulator.id}`}
                onClick={() =>
                  trackEvent('select_content', {
                    content_type: 'emulator',
                    item_id: emulator.id,
                    content_source: 'home_popular_emulators',
                  })
                }
                className={cn(
                  keySurfaceClassName,
                  pressMotionClassName,
                  'flex min-h-19 items-center gap-3.5 rounded-list px-4 py-3',
                )}
              >
                <EmulatorLogo name={emulator.name} logo={emulator.logo} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold wrap-anywhere">{emulator.name}</span>
                  <span className="line-clamp-2 text-sm text-soft">
                    {getSystemsLabel(emulator.systems)}
                  </span>
                </span>
                <span className="text-soft tabular-nums">
                  {emulator.listingCount.toLocaleString('en')}
                </span>
              </Link>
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
