import { type Metadata } from 'next'
import { BrowseSkeleton } from '@/features/reports/browse/client/BrowseSkeleton'
import { BrowsePage } from '@/features/reports/browse/client/first-page/BrowsePage'
import { GameSkeletons } from '@/features/reports/browse/client/games/GameSkeletons'
import { GamesPage } from '@/features/reports/browse/client/games/GamesPage'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { getFirstGames } from '@/server/api/first-pages'

export const metadata: Metadata = generatePageMetadata(
  'Games',
  'Search games by title, system, device and emulator, and see how they run.',
  '/games',
)

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default function Page(props: Props) {
  return (
    <BrowsePage
      skeleton={
        <BrowseSkeleton title="Games">
          <GameSkeletons />
        </BrowseSkeleton>
      }
    >
      <GamesPage firstPage={getFirstGames(props.searchParams)} />
    </BrowsePage>
  )
}
