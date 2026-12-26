import { type Metadata } from 'next'
import { Suspense } from 'react'
import { GamePageContent } from '@/app/games/[id]/components/GamePageContent'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { getGameForSEO } from '@/server/db/seo-queries'
import { GameDetailsPageSkeleton } from './components/GameDetailsPageSkeleton'
import { getGameDescription } from './game-description'

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const game = await getGameForSEO(params.id)

  if (!game) return { title: 'Game not found', robots: { index: false } }

  return generatePageMetadata(
    `${game.title} (${game.system.name})`,
    getGameDescription(game),
    `/games/${game.id}`,
    game.imageUrl,
  )
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<GameDetailsPageSkeleton />}>
      <GamePageContent params={props.params} searchParams={props.searchParams} />
    </Suspense>
  )
}
