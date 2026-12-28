import { type Metadata } from 'next'
import { Suspense } from 'react'
import { LoadingSpinner } from '@/components/ui'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { ListingsPage } from './ListingsPage'

export const metadata: Metadata = generatePageMetadata(
  'Handheld Compatibility Reports',
  'Explore user-submitted compatibility reports for games running on various emulators and devices. Filter by performance, device type, and more.',
  '/listings',
)

export default function Page() {
  return (
    <Suspense fallback={<LoadingSpinner size="lg" />}>
      <ListingsPage />
    </Suspense>
  )
}
