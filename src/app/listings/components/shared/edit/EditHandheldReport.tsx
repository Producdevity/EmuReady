'use client'

import { AddReportSkeleton } from '@/app/listings/components/shared/create/AddReportSkeleton'
import { ReportLoadError } from '@/app/listings/components/shared/ReportLoadError'
import { type ReportEditAccess } from '@/features/reports/edit/shared/report-edit.schemas'
import { api } from '@/lib/api'
import { EditHandheldReportForm } from './EditHandheldReportForm'
import { useReportEdit } from './useReportEdit'

interface Props {
  reportId: string
  access: ReportEditAccess
}

export function EditHandheldReport(props: Props) {
  const input = { id: props.reportId }
  const edit = useReportEdit('handheld', props.reportId)
  const reportQuery = api.listings.getForUserEdit.useQuery(input, edit.loadOptions)
  const game = api.listings.byId.useQuery(input).data?.game
  const updateMutation = api.listings.update.useMutation(edit.saveOptions)

  if (reportQuery.error) {
    return (
      <ReportLoadError
        reportType="handheld"
        reportId={props.reportId}
        message={reportQuery.error.message}
      />
    )
  }
  if (!reportQuery.data) return <AddReportSkeleton />

  return (
    <EditHandheldReportForm
      report={reportQuery.data}
      game={game}
      access={props.access}
      isSaving={updateMutation.isPending || updateMutation.isSuccess}
      onSave={(values) => updateMutation.mutate(values)}
    />
  )
}
