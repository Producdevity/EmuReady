import { type Metadata } from 'next'
import { BrowseSkeleton } from '@/features/reports/browse/client/BrowseSkeleton'
import { BrowsePage } from '@/features/reports/browse/client/first-page/BrowsePage'
import { ReportSkeletons } from '@/features/reports/browse/client/reports/ReportSkeletons'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { getFirstReports } from '@/server/api/first-pages'
import { ReportsPage } from './ReportsPage'

export const metadata: Metadata = generatePageMetadata(
  'Handheld Compatibility Reports',
  'See how games run on handhelds and phones: rating, emulator and settings from players.',
  '/listings',
)

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default function Page(props: Props) {
  return (
    <BrowsePage
      skeleton={
        <BrowseSkeleton title="Handheld Reports">
          <ReportSkeletons />
        </BrowseSkeleton>
      }
    >
      <ReportsPage type="handheld" firstPage={getFirstReports('handheld', props.searchParams)} />
    </BrowsePage>
  )
}
