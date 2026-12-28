'use client'

import { ReportEditDialog } from '@/features/reports/edit/client/ReportEditDialog'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { api } from '@/lib/api'
import { EditHandheldReportForm } from './EditHandheldReportForm'
import { useReportEdit } from './useReportEdit'

interface Props {
  reportId: string
  access: ReportEditAccess
  onClose: () => void
  onSuccess?: () => void
}

export function EditHandheldReportModal(props: Props) {
  const edit = useReportEdit({ ...props, reportType: 'handheld' })
  const reportQuery = api.listings.getForUserEdit.useQuery({ id: props.reportId }, edit.loadOptions)
  const updateMutation = api.listings.update.useMutation(edit.saveOptions)

  return (
    <ReportEditDialog
      title={edit.title}
      access={props.access}
      loadError={reportQuery.error?.message}
      isSaving={updateMutation.isPending}
      onClose={props.onClose}
    >
      {reportQuery.data && (
        <EditHandheldReportForm
          report={reportQuery.data}
          isSaving={updateMutation.isPending}
          onSave={(values) => updateMutation.mutate(values)}
          onCancel={props.onClose}
        />
      )}
    </ReportEditDialog>
  )
}
