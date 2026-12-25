import { type Metadata } from 'next'
import { Suspense } from 'react'
import { BrowseSkeleton } from '@/features/reports/browse/client/BrowseSkeleton'
import { ReportSkeletons } from '@/features/reports/browse/client/reports/ReportSkeletons'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { ReportsPage } from './ReportsPage'

export const metadata: Metadata = generatePageMetadata(
  'Handheld Compatibility Reports',
  'Explore user-submitted compatibility reports for games running on various emulators and devices. Filter by performance, device type, and more.',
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
