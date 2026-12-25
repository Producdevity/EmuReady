import { Suspense } from 'react'
import { CatalogSkeleton } from '@/components/catalog/CatalogSkeleton'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { DevicesPage } from './DevicesPage'
import type { Metadata } from 'next'

export const metadata: Metadata = generatePageMetadata(
  'Devices',
  'Handhelds, phones and tablets, with the games that run well on them.',
  '/devices',
)

export default function Page() {
  return (
    <Suspense fallback={<CatalogSkeleton title="Devices" />}>
      <DevicesPage />
    </Suspense>
  )
}
