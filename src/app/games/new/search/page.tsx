import { type Metadata } from 'next'
import { Suspense } from 'react'
import { AddGamePage } from '@/app/games/new/AddGamePage'
import { AddGamePageSkeleton } from '@/app/games/new/components/AddGamePageSkeleton'
import { generatePageMetadata } from '@/lib/seo/metadata'

export const metadata: Metadata = generatePageMetadata(
  'Add game from TheGamesDB',
  'Search TheGamesDB and add a game to EmuReady.',
  '/games/new/search',
)

export default function Page() {
  return (
    <Suspense fallback={<AddGamePageSkeleton />}>
      <AddGamePage method="tgdb" />
    </Suspense>
  )
}
