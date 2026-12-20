'use client'

import { AdminReportEditPage } from '@/app/admin/components/report-edit'
import { api } from '@/lib/api'
import ListingEditForm from './components/ListingEditForm'

interface Props {
  listingId: string
}

export default function EditListingClientPage(props: Props) {
  const listingQuery = api.listings.getForEdit.useQuery({ id: props.listingId })

  return (
    <AdminReportEditPage
      reportType="handheld"
      query={listingQuery}
      gameTitle={(listing) => listing.game.title}
    >
      {(listing) => <ListingEditForm listing={listing} />}
    </AdminReportEditPage>
  )
}
