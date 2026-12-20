'use client'

import { AdminReportEditPage } from '@/app/admin/components/report-edit'
import { api } from '@/lib/api'
import PcListingEditForm from './components/PcListingEditForm'

interface Props {
  pcListingId: string
}

export default function EditPcListingClientPage(props: Props) {
  const pcListingQuery = api.pcListings.getForEdit.useQuery({ id: props.pcListingId })

  return (
    <AdminReportEditPage
      reportType="pc"
      query={pcListingQuery}
      gameTitle={(pcListing) => pcListing.game.title}
    >
      {(pcListing) => <PcListingEditForm pcListing={pcListing} />}
    </AdminReportEditPage>
  )
}
