import { type Metadata } from 'next'
import { Suspense } from 'react'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { AddGamePage } from './AddGamePage'
import { AddGamePageSkeleton } from './components/AddGamePageSkeleton'

export const metadata: Metadata = generatePageMetadata(
  'Add game',
  'Add a game to EmuReady by title, system and images.',
  '/games/new',
)

export default function Page() {
  return (
    <Suspense fallback={<AddGamePageSkeleton />}>
      <AddGamePage method="manual" />
    </Suspense>
  )
}
