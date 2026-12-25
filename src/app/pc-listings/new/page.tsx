import { type Metadata } from 'next'
import { Suspense } from 'react'
import { AddReportPage } from '@/app/listings/components/shared/create/AddReportPage'
import { AddReportSkeleton } from '@/app/listings/components/shared/create/AddReportSkeleton'
import { generatePageMetadata } from '@/lib/seo/metadata'

export const metadata: Metadata = generatePageMetadata(
  'Add PC Report',
  'Report how a game runs in an emulator on your PC, with the hardware and the settings.',
  '/pc-listings/new',
)

export default function Page() {
  return (
    <Suspense fallback={<AddReportSkeleton />}>
      <AddReportPage />
    </Suspense>
  )
}
