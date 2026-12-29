import { type Metadata } from 'next'
import { ReportsPage } from '@/app/listings/ReportsPage'
import { BrowseSkeleton } from '@/features/reports/browse/client/BrowseSkeleton'
import { BrowsePage } from '@/features/reports/browse/client/first-page/BrowsePage'
import { ReportSkeletons } from '@/features/reports/browse/client/reports/ReportSkeletons'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { getFirstReports } from '@/server/api/first-pages'

export const metadata: Metadata = generatePageMetadata(
  'PC Compatibility Reports',
  'See how games run in emulators on Windows, Linux and macOS: rating, hardware and settings from players.',
  '/pc-listings',
)

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default function Page(props: Props) {
  return (
    <BrowsePage
      skeleton={
        <BrowseSkeleton title="PC Reports">
          <ReportSkeletons />
        </BrowseSkeleton>
      }
    >
      <ReportsPage type="pc" firstPage={getFirstReports('pc', props.searchParams)} />
    </BrowsePage>
  )
}
