'use client'

import { useUser } from '@clerk/nextjs'
import { ReportEditButton } from '@/features/reports/edit/client/ReportEditButton'
import { api } from '@/lib/api'
import EditListingModal from './EditListingModal'

interface Props {
  listingId: string
  onSuccess?: () => void
}

function EditListingButton(props: Props) {
  const { user } = useUser()
  const accessQuery = api.listings.canEdit.useQuery(
    { id: props.listingId },
    { enabled: Boolean(user), refetchOnWindowFocus: true },
  )

  if (!user) return null

  return (
    <ReportEditButton
      accessQuery={accessQuery}
      renderDialog={(dialog) => (
        <EditListingModal {...dialog} listingId={props.listingId} onSuccess={props.onSuccess} />
      )}
    />
  )
}

export default EditListingButton
