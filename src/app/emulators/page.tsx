import { type Metadata } from 'next'
import { Suspense } from 'react'
import { CatalogSkeleton } from '@/components/catalog/CatalogSkeleton'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { EmulatorsPage } from './EmulatorsPage'

export const metadata: Metadata = generatePageMetadata(
  'Emulators',
  'Emulators with their systems, the games that run well and the settings that players use.',
  '/emulators',
)

export default function Page() {
  return (
    <Suspense fallback={<CatalogSkeleton title="Emulators" />}>
      <EmulatorsPage />
    </Suspense>
  )
}
