'use client'

import { toast } from 'sonner'
import { ReportEditDialog } from '@/features/reports/edit/client/ReportEditDialog'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { api } from '@/lib/api'
import { EditPcListingForm } from './EditPcListingForm'

interface Props {
  onClose: () => void
  pcListingId: string
  access: ReportEditAccess
  onSuccess?: () => void
}

function EditPcListingModal(props: Props) {
  const utils = api.useUtils()

  // Every opening starts from the saved report, so nothing is cached between two edits.
  const pcListingQuery = api.pcListings.getForUserEdit.useQuery(
    { id: props.pcListingId },
    { gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false },
  )

  const updateMutation = api.pcListings.update.useMutation({
    onSuccess: () => {
      toast.success('PC Report updated')
      props.onClose()
      props.onSuccess?.()
    },
    onError: (error) => {
      toast.error(error.message)
      void utils.pcListings.canEdit.invalidate({ id: props.pcListingId })
    },
  })

  return (
    <ReportEditDialog
      title="Edit PC Report"
      access={props.access}
      loadError={pcListingQuery.error?.message}
      isSaving={updateMutation.isPending}
      onClose={props.onClose}
    >
      {pcListingQuery.data && (
        <EditPcListingForm
          pcListing={pcListingQuery.data}
          isSaving={updateMutation.isPending}
          onSave={(values) => updateMutation.mutate(values)}
          onCancel={props.onClose}
        />
      )}
    </ReportEditDialog>
  )
}

export default EditPcListingModal
