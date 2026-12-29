import { type Metadata } from 'next'
import { BrowsePage } from '@/features/reports/browse/client/first-page/BrowsePage'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { getFirstEmulators } from '@/server/api/first-pages'
import { EmulatorsSkeleton } from './components/EmulatorsSkeleton'
import { EmulatorsPage } from './EmulatorsPage'

export const metadata: Metadata = generatePageMetadata(
  'Emulators',
  'Emulators for each system, ranked by how players rate the games in them.',
  '/emulators',
)

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default function Page(props: Props) {
  return (
    <BrowsePage skeleton={<EmulatorsSkeleton />}>
      <EmulatorsPage firstPage={getFirstEmulators(props.searchParams)} />
    </BrowsePage>
  )
}
