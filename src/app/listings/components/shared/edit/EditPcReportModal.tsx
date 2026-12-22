'use client'

import { ReportEditDialog } from '@/features/reports/edit/client/ReportEditDialog'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { api } from '@/lib/api'
import { EditPcReportForm } from './EditPcReportForm'
import { useReportEdit } from './useReportEdit'

interface Props {
  reportId: string
  access: ReportEditAccess
  onClose: () => void
  onSuccess?: () => void
}

export function EditPcReportModal(props: Props) {
  const edit = useReportEdit({ ...props, reportType: 'pc' })
  const reportQuery = api.pcListings.getForUserEdit.useQuery(
    { id: props.reportId },
    edit.loadOptions,
  )
  const updateMutation = api.pcListings.update.useMutation(edit.saveOptions)

  return (
    <ReportEditDialog
      title={edit.title}
      access={props.access}
      loadError={reportQuery.error?.message}
      isSaving={updateMutation.isPending}
      onClose={props.onClose}
    >
      {reportQuery.data && (
        <EditPcReportForm
          report={reportQuery.data}
          isSaving={updateMutation.isPending}
          onSave={(values) => updateMutation.mutate(values)}
          onCancel={props.onClose}
        />
      )}
    </ReportEditDialog>
  )
}
