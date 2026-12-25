'use client'

import { AddReportSkeleton } from '@/app/listings/components/shared/create/AddReportSkeleton'
import { ReportLoadError } from '@/app/listings/components/shared/ReportLoadError'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { api } from '@/lib/api'
import { EditPcReportForm } from './EditPcReportForm'
import { useReportEdit } from './useReportEdit'

interface Props {
  reportId: string
  access: ReportEditAccess
}

export function EditPcReport(props: Props) {
  const input = { id: props.reportId }
  const edit = useReportEdit('pc', props.reportId)
  const reportQuery = api.pcListings.getForUserEdit.useQuery(input, edit.loadOptions)
  const game = api.pcListings.byId.useQuery(input).data?.game
  const updateMutation = api.pcListings.update.useMutation(edit.saveOptions)

  if (reportQuery.error) {
    return (
      <ReportLoadError
        reportType="pc"
        reportId={props.reportId}
        message={reportQuery.error.message}
      />
    )
  }
  if (!reportQuery.data) return <AddReportSkeleton />

  return (
    <EditPcReportForm
      report={reportQuery.data}
      game={game}
      access={props.access}
      isSaving={updateMutation.isPending || updateMutation.isSuccess}
      onSave={(values) => updateMutation.mutate(values)}
    />
  )
}
