'use client'

import Link from 'next/link'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { CountPlaceholder } from './CountPlaceholder'

const linkClassName = 'text-ink underline decoration-edge underline-offset-4 hover:text-accent'

export function HomeIntro() {
  const { data, isPending } = api.listings.statistics.useQuery()

  function renderCount(count: number | undefined, size: string) {
    if (count !== undefined) return `${count.toLocaleString('en')} `
    return isPending ? (
      <>
        <CountPlaceholder size={size} />{' '}
      </>
    ) : null
  }

  return (
    <div>
      <h1 className="text-hero text-balance">Check if a game runs on your device</h1>
      <p className="mt-3 max-w-xl text-[1.0625rem] leading-relaxed text-soft desk:mt-4.5 desk:text-lg">
        {renderCount(data && data.listings + data.pcListings, '00,000')}
        Compatibility Reports from players for{' '}
        <Link
          href="/games"
          className={linkClassName}
          onClick={() =>
            trackEvent('navigation_click', {
              menu_item: 'Browse Games',
              nav_location: 'home_actions',
            })
          }
        >
          {renderCount(data?.games, '0,000')}
          games
        </Link>
        , on{' '}
        <Link
          href="/listings"
          className={linkClassName}
          onClick={() =>
            trackEvent('navigation_click', {
              menu_item: 'Browse Handheld Compatibility',
              nav_location: 'home_actions',
            })
          }
        >
          {renderCount(data?.devices, '000')}
          handhelds and phones
        </Link>
        , and on{' '}
        <Link
          href="/pc-listings"
          className={linkClassName}
          onClick={() =>
            trackEvent('navigation_click', {
              menu_item: 'Browse PC Compatibility',
              nav_location: 'home_actions',
            })
          }
        >
          PC
        </Link>
        .
      </p>
    </div>
  )
}
