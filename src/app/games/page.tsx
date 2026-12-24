import { type Metadata } from 'next'
import { Suspense } from 'react'
import { BrowseSkeleton } from '@/features/reports/browse/client/BrowseSkeleton'
import { GameSkeletons } from '@/features/reports/browse/client/games/GameSkeletons'
import { GamesPage } from '@/features/reports/browse/client/games/GamesPage'
import { generatePageMetadata } from '@/lib/seo/metadata'

export const metadata: Metadata = generatePageMetadata(
  'Games',
  'Browse our extensive database of games with emulator compatibility reports. Search by game title, system, or genre.',
  '/games',
)

export default function Page() {
  return (
    <Suspense
      fallback={
        <BrowseSkeleton title="Games">
          <GameSkeletons isNarrow={false} />
        </BrowseSkeleton>
      }
    >
      <GamesPage />
    </Suspense>
  )
}
