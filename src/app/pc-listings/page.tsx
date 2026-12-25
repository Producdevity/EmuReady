import { type Metadata } from 'next'
import { Suspense } from 'react'
import { ReportsPage } from '@/app/listings/ReportsPage'
import { BrowseSkeleton } from '@/features/reports/browse/client/BrowseSkeleton'
import { ReportSkeletons } from '@/features/reports/browse/client/reports/ReportSkeletons'
import { generatePageMetadata } from '@/lib/seo/metadata'

export const metadata: Metadata = generatePageMetadata(
  'PC Compatibility Reports',
  'See how games run in emulators on Windows, Linux and macOS: rating, hardware and settings from players.',
  '/pc-listings',
)

export default function Page() {
  return (
    <Suspense
      fallback={
        <BrowseSkeleton title="PC Reports">
          <ReportSkeletons />
        </BrowseSkeleton>
      }
    >
      <ReportsPage type="pc" />
    </Suspense>
  )
}
