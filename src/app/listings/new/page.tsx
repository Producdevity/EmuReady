import { type Metadata } from 'next'
import { Suspense } from 'react'
import { AddReportPage } from '@/app/listings/components/shared/create/AddReportPage'
import { AddReportSkeleton } from '@/app/listings/components/shared/create/AddReportSkeleton'
import { generatePageMetadata } from '@/lib/seo/metadata'

export const metadata: Metadata = generatePageMetadata(
  'Add Handheld Report',
  'Report how a game runs on your handheld or phone, with the emulator and its settings.',
  '/listings/new',
)

export default function Page() {
  return (
    <Suspense fallback={<AddReportSkeleton />}>
      <AddReportPage />
    </Suspense>
  )
}
