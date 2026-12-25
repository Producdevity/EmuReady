'use client'

import Link from 'next/link'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'

const linkClassName = 'text-ink underline decoration-edge underline-offset-4 hover:text-accent'

export function HomeIntro() {
  const { data } = api.listings.statistics.useQuery()
  const reports = data && (data.listings + data.pcListings).toLocaleString('en')

  return (
    <div>
      <h1 className="text-hero text-balance">Check if a game runs on your device</h1>
      <p className="mt-3 max-w-xl text-[1.0625rem] leading-relaxed text-soft desk:mt-4.5 desk:text-lg">
        {reports ? `${reports} Compatibility Reports` : 'Compatibility Reports'} from players for{' '}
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
          {data ? `${data.games.toLocaleString('en')} games` : 'games'}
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
          {data
            ? `${data.devices.toLocaleString('en')} handhelds and phones`
            : 'handhelds and phones'}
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
