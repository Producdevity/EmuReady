'use client'

import { toast } from 'sonner'
import { ReportEditDialog } from '@/features/reports/edit/client/ReportEditDialog'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { api } from '@/lib/api'
import { EditListingForm } from './EditListingForm'

interface Props {
  onClose: () => void
  listingId: string
  access: ReportEditAccess
  onSuccess?: () => void
}

function EditListingModal(props: Props) {
  const utils = api.useUtils()

  // Every opening starts from the saved report, so nothing is cached between two edits.
  const listingQuery = api.listings.getForUserEdit.useQuery(
    { id: props.listingId },
    { gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false },
  )

  const updateMutation = api.listings.update.useMutation({
    onSuccess: () => {
      toast.success('Handheld Report updated')
      props.onClose()
      props.onSuccess?.()
    },
    onError: (error) => {
      toast.error(error.message)
      void utils.listings.canEdit.invalidate({ id: props.listingId })
    },
  })

  return (
    <ReportEditDialog
      title="Edit Handheld Report"
      access={props.access}
      loadError={listingQuery.error?.message}
      isSaving={updateMutation.isPending}
      onClose={props.onClose}
    >
      {listingQuery.data && (
        <EditListingForm
          listing={listingQuery.data}
          isSaving={updateMutation.isPending}
          onSave={(values) => updateMutation.mutate(values)}
          onCancel={props.onClose}
        />
      )}
    </ReportEditDialog>
  )
}

export default EditListingModal
