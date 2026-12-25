'use client'

import Link from 'next/link'
import { SiteSearchField } from '@/features/games/search/client/SiteSearchField'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'

const linkClassName = 'text-ink underline decoration-edge underline-offset-4 hover:text-accent'

export function HomeHero() {
  const { data } = api.listings.statistics.useQuery()
  const reports = data && (data.listings + data.pcListings).toLocaleString('en')

  return (
    <div>
      <h1 className="text-hero text-balance">Check if a game runs on your device</h1>
      <p className="mt-3 mb-5 max-w-xl text-[1.0625rem] leading-relaxed text-soft desk:mt-4.5 desk:mb-6.5 desk:text-lg">
        {reports ? `${reports} Compatibility Reports` : 'Compatibility Reports'} from players, for{' '}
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
        , and for{' '}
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
      <SiteSearchField
        location="home"
        results="floating"
        inputClassName="h-13.5 rounded-[1.25rem] text-base desk:h-15 desk:text-lg"
      />
    </div>
  )
}
