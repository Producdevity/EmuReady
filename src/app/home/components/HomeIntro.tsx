'use client'

import { api } from '@/lib/api'
import { CountPlaceholder } from './CountPlaceholder'

export function HomeIntro() {
  const { data, isPending } = api.listings.statistics.useQuery()

  return (
    <div>
      <h1 className="text-hero text-balance">Check if a game runs on your device</h1>
      <p className="mt-3 text-[1.0625rem] leading-relaxed text-soft desk:mt-4 desk:text-lg">
        {data && <span>{(data.listings + data.pcListings).toLocaleString('en')}</span>}
        {isPending && <CountPlaceholder size="00,000" />} Compatibility Reports for handhelds,
        phones and PCs.
      </p>
    </div>
  )
}
