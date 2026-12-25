import { type Metadata } from 'next'
import { Suspense } from 'react'
import { BrowseSkeleton } from '@/features/reports/browse/client/BrowseSkeleton'
import { ReportSkeletons } from '@/features/reports/browse/client/reports/ReportSkeletons'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { ReportsPage } from './ReportsPage'

export const metadata: Metadata = generatePageMetadata(
  'Handheld Compatibility Reports',
  'See how games run on handhelds and phones: rating, emulator and settings from players.',
  '/listings',
)

export default function Page() {
  return (
    <Suspense
      fallback={
        <BrowseSkeleton title="Handheld Reports">
          <ReportSkeletons />
        </BrowseSkeleton>
      }
    >
      <ReportsPage type="handheld" />
    </Suspense>
  )
}
