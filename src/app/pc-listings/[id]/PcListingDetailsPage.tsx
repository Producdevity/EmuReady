'use client'

import { useParams } from 'next/navigation'
import { PcReportDetails } from '@/app/listings/components/shared/details/ReportDetails'
import { ListingDetailSkeleton } from '@/app/listings/shared/components'
import { MissingReport } from '@/features/reports/delete/client/MissingReport'
import { BlockedReportNotice } from '@/features/user-blocks/client/components/BlockedReportNotice'
import { getBlockedContent } from '@/features/user-blocks/client/utils/getBlockedContent'
import { api } from '@/lib/api'
import sanitizeForClient from '@/utils/sanitizeForClient'

function PcListingDetailsPage() {
  const params = useParams()

  const pcListingQuery = api.pcListings.byId.useQuery({
    id: params.id as string,
  })

  if (pcListingQuery.isPending) {
    return <ListingDetailSkeleton variant="pc" />
  }

  const blocked = getBlockedContent(pcListingQuery.error)
  if (blocked) return <BlockedReportNotice blocked={blocked} backHref="/pc-listings" />

  if (pcListingQuery.error || !pcListingQuery.data) {
    return (
      <MissingReport
        reportType="pc"
        reportId={params.id as string}
        backHref="/pc-listings"
        skeleton={<ListingDetailSkeleton variant="pc" />}
      />
    )
  }

  return <PcReportDetails report={sanitizeForClient(pcListingQuery.data)} />
}

export default PcListingDetailsPage
