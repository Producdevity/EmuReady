import { type Metadata } from 'next'
import { Suspense } from 'react'
import { GamePageContent } from '@/app/games/[id]/components/GamePageContent'
import { generatePageMetadata } from '@/lib/seo/metadata'
import { getGameForSEO } from '@/server/db/seo-queries'
import { GameDetailsPageSkeleton } from './components/GameDetailsPageSkeleton'

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const game = await getGameForSEO(params.id)

  if (!game) return generatePageMetadata('Game Not Found')

  const description = `View compatibility reports for ${game.title} across various emulators and devices`

  return generatePageMetadata(
    game.title,
    description,
    `/games/${game.id}`,
    game.imageUrl || undefined,
  )
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<GameDetailsPageSkeleton />}>
      <GamePageContent params={props.params} />
    </Suspense>
  )
}
