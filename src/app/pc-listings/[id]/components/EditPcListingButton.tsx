'use client'

import { useUser } from '@clerk/nextjs'
import { ReportEditButton } from '@/features/reports/edit/client/ReportEditButton'
import { api } from '@/lib/api'
import EditPcListingModal from './EditPcListingModal'

interface Props {
  pcListingId: string
  onSuccess?: () => void
}

function EditPcListingButton(props: Props) {
  const { user } = useUser()
  const accessQuery = api.pcListings.canEdit.useQuery(
    { id: props.pcListingId },
    { enabled: Boolean(user), refetchOnWindowFocus: true },
  )

  if (!user) return null

  return (
    <ReportEditButton
      accessQuery={accessQuery}
      renderDialog={(dialog) => (
        <EditPcListingModal
          {...dialog}
          pcListingId={props.pcListingId}
          onSuccess={props.onSuccess}
        />
      )}
    />
  )
}

export default EditPcListingButton
