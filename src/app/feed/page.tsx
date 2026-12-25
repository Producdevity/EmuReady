import { type Metadata } from 'next'
import { Suspense } from 'react'
import { FeedLoading } from './components/FeedLoading'
import FeedPage from './FeedPage'

export const metadata: Metadata = {
  title: 'Activity - EmuReady',
  description: 'New Compatibility Reports from the users you follow on EmuReady.',
}

export default function Page() {
  return (
    <Suspense fallback={<FeedLoading />}>
      <FeedPage />
    </Suspense>
  )
}
