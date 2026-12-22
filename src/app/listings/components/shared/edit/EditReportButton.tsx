'use client'

import { useUser } from '@clerk/nextjs'
import { ReportEditButton } from '@/features/reports/edit/client/ReportEditButton'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { EditHandheldReportModal } from './EditHandheldReportModal'
import { EditPcReportModal } from './EditPcReportModal'

interface Props {
  reportType: ListingType
  reportId: string
  onSuccess?: () => void
}

export function EditReportButton(props: Props) {
  const { user } = useUser()
  const router = props.reportType === 'handheld' ? api.listings : api.pcListings
  const accessQuery = router.canEdit.useQuery(
    { id: props.reportId },
    { enabled: Boolean(user), refetchOnWindowFocus: true },
  )

  if (!user) return null

  const EditReportModal =
    props.reportType === 'handheld' ? EditHandheldReportModal : EditPcReportModal

  return (
    <ReportEditButton
      accessQuery={accessQuery}
      renderDialog={(dialog) => (
        <EditReportModal {...dialog} reportId={props.reportId} onSuccess={props.onSuccess} />
      )}
    />
  )
}
