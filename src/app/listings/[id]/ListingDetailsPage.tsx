'use client'

import { useParams } from 'next/navigation'
import { HandheldReportDetails } from '@/app/listings/components/shared/details/ReportDetails'
import { ListingDetailSkeleton } from '@/app/listings/shared/components'
import { MissingReport } from '@/features/reports/delete/client/MissingReport'
import { BlockedReportNotice } from '@/features/user-blocks/client/components/BlockedReportNotice'
import { getBlockedContent } from '@/features/user-blocks/client/utils/getBlockedContent'
import { api } from '@/lib/api'
import sanitizeForClient from '@/utils/sanitizeForClient'

function ListingDetailsPage() {
  const params = useParams()

  const listingQuery = api.listings.byId.useQuery({ id: params.id as string })

  if (listingQuery.isPending) {
    return <ListingDetailSkeleton variant="handheld" />
  }

  const blocked = getBlockedContent(listingQuery.error)
  if (blocked) return <BlockedReportNotice blocked={blocked} backHref="/listings" />

  if (listingQuery.error || !listingQuery.data) {
    return (
      <MissingReport
        reportType="handheld"
        reportId={params.id as string}
        backHref="/listings"
        skeleton={<ListingDetailSkeleton variant="handheld" />}
      />
    )
  }

  return <HandheldReportDetails report={sanitizeForClient(listingQuery.data)} />
}

export default ListingDetailsPage
