import { type Metadata } from 'next'
import { Suspense } from 'react'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { FeedLoading } from './components/FeedLoading'
import FeedPage from './FeedPage'

export const metadata: Metadata = {
  ...generatePageMetadata(
    'Activity',
    'New Compatibility Reports from the users you follow on EmuReady.',
    '/feed',
  ),
  robots: { index: false },
}

export default function Page() {
  return (
    <Suspense fallback={<FeedLoading />}>
      <FeedPage />
    </Suspense>
  )
}
