import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { GameDetailsPage } from '@/app/games/[id]/GameDetailsPage'
import { PageWithMetadata } from '@/components/seo/PageWithMetadata'
import { generateStructuredData, generateBreadcrumbStructuredData } from '@/lib/seo/metadata'
import { getGameForSEO } from '@/server/db/seo-queries'
import { GameDetailsPageSkeleton } from './GameDetailsPageSkeleton'

interface Props {
  params: Promise<{ id: string }>
}

export async function GamePageContent(props: Props) {
  const params = await props.params
  const game = await getGameForSEO(params.id)

  if (!game) notFound()

  const pageStructuredData = generateStructuredData('WebPage', {
    name: game.title,
    description: `Compatibility reports for ${game.title}`,
    url: `/games/${game.id}`,
  })

  const breadcrumbData = generateBreadcrumbStructuredData([
    { name: 'Home', url: '/' },
    { name: 'Games', url: '/games' },
    { name: game.title, url: `/games/${game.id}` },
  ])

  return (
    <PageWithMetadata structuredData={[pageStructuredData, breadcrumbData]}>
      <Suspense fallback={<GameDetailsPageSkeleton />}>
        <GameDetailsPage gameId={game.id} />
      </Suspense>
    </PageWithMetadata>
  )
}
