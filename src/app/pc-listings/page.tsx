import { type Metadata } from 'next'
import { Suspense } from 'react'
import { ReportsPage } from '@/app/listings/ReportsPage'
import { BrowseSkeleton } from '@/features/reports/browse/client/BrowseSkeleton'
import { ReportSkeletons } from '@/features/reports/browse/client/reports/ReportSkeletons'
import { generatePageMetadata } from '@/lib/seo/metadata'

export const metadata: Metadata = generatePageMetadata(
  'PC Compatibility Reports',
  'Browse PC emulator compatibility reports. Find optimal settings for running games on Windows, Mac, and Linux systems.',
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
