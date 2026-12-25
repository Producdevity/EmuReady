import { type Metadata } from 'next'
import { Suspense } from 'react'
import { BrowseSkeleton } from '@/features/reports/browse/client/BrowseSkeleton'
import { GameSkeletons } from '@/features/reports/browse/client/games/GameSkeletons'
import { GamesPage } from '@/features/reports/browse/client/games/GamesPage'
import { generatePageMetadata } from '@/lib/seo/metadata'

export const metadata: Metadata = generatePageMetadata(
  'Games',
  'Search games by title, system, device and emulator, and see how they run.',
  '/games',
)

export default function Page() {
  return (
    <Suspense
      fallback={
        <BrowseSkeleton title="Games">
          <GameSkeletons />
        </BrowseSkeleton>
      }
    >
      <GamesPage />
    </Suspense>
  )
}
