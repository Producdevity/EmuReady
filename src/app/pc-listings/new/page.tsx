import { type Metadata } from 'next'
import { Suspense } from 'react'
import { LoadingSpinner } from '@/components/ui'
import { generatePageMetadata } from '@/lib/seo/metadata'
import NewPcListingPage from './NewPcListingPage'

export const metadata: Metadata = generatePageMetadata(
  'Create PC Compatibility Report',
  'Share your PC gaming experience. Report game performance on your Windows, Mac, or Linux system.',
  '/pc-listings/new',
)

export default function Page() {
  return (
    <Suspense fallback={<LoadingSpinner size="lg" />}>
      <NewPcListingPage />
    </Suspense>
  )
}
