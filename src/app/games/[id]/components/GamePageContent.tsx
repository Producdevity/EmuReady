import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { getGameDescription } from '@/app/games/[id]/game-description'
import { GameDetailsPage } from '@/app/games/[id]/GameDetailsPage'
import { PageWithMetadata } from '@/components/seo/PageWithMetadata'
import { breadcrumbData, gamePageData } from '@/lib/seo/structured-data'
import { getGameForSEO } from '@/server/db/seo-queries'
import { getGamePreview } from './game-preview'
import { GameDetailsPageSkeleton } from './GameDetailsPageSkeleton'

interface Props {
  params: Promise<{ id: string }>
}

export async function GamePageContent(props: Props) {
  const params = await props.params
  const game = await getGameForSEO(params.id)

  if (!game) notFound()

  const preview = getGamePreview(game)
  const path = `/games/${game.id}`
  const pageData = gamePageData({
    path,
    description: getGameDescription(game),
    game: { ...game, systemName: game.system.name },
  })
  const breadcrumbs = breadcrumbData([
    { name: 'Games', path: '/games' },
    { name: game.title, path },
  ])

  return (
    <PageWithMetadata structuredData={[pageData, breadcrumbs]}>
      <Suspense fallback={<GameDetailsPageSkeleton preview={preview} />}>
        <GameDetailsPage gameId={game.id} preview={preview} />
      </Suspense>
    </PageWithMetadata>
  )
}
