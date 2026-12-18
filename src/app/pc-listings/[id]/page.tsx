import { type Metadata } from 'next'
import { Suspense } from 'react'
import { ListingDetailSkeleton } from '@/app/listings/shared/components'
import { PageWithMetadata } from '@/components/seo/PageWithMetadata'
import { generatePageMetadata, generateStructuredData } from '@/lib/seo/metadata'
import { getPcListingForSEO } from '@/server/db/seo-queries'
import PcListingDetailsPage from './PcListingDetailsPage'

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const listing = await getPcListingForSEO(params.id)

  if (!listing) {
    return {
      ...generatePageMetadata('PC Compatibility Report', undefined, `/pc-listings/${params.id}`),
      robots: { index: false },
    }
  }

  const description = `${listing.game.title} running on ${listing.emulator.name} using ${listing.cpu.modelName}${listing.gpu ? ` with ${listing.gpu.modelName}` : ''}. Performance: ${listing.performance.label}`

  return generatePageMetadata(
    `${listing.game.title} on ${listing.emulator.name}`,
    description,
    `/pc-listings/${listing.id}`,
    listing.game.imageUrl || undefined,
  )
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<ListingDetailSkeleton variant="pc" />}>
      <PcListingPageContent params={props.params} />
    </Suspense>
  )
}

async function PcListingPageContent(props: Props) {
  const params = await props.params
  const listing = await getPcListingForSEO(params.id)

  if (!listing) return <PcListingDetailsPage />

  const structuredData = generateStructuredData('Review', {
    gameName: listing.game.title,
    emulatorName: listing.emulator.name,
    deviceName: `${listing.cpu.modelName}${listing.gpu ? ` / ${listing.gpu.modelName}` : ''}`,
    authorName: listing.author?.name || 'Anonymous',
    datePublished: listing.createdAt.toISOString(),
    performanceRating: listing.performance.rank,
    compatibilityNotes: listing.notes || undefined,
  })

  return (
    <PageWithMetadata structuredData={structuredData}>
      <Suspense fallback={<ListingDetailSkeleton variant="pc" />}>
        <PcListingDetailsPage />
      </Suspense>
    </PageWithMetadata>
  )
}
