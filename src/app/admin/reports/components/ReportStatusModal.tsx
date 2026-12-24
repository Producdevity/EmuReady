'use client'

import { type AdminReportWithDetails } from '@/app/admin/reports/adminReport'
import { ReportStatusModalContent } from './ReportStatusModalContent'

interface Props {
  isOpen: boolean
  onClose: () => void
  report?: AdminReportWithDetails
  onSuccess: () => void
}

function ReportStatusModal(props: Props) {
  if (!props.isOpen || !props.report) return null

  return (
    <ReportStatusModalContent
      key={`${props.report.kind}:${props.report.id}`}
      report={props.report}
      onClose={props.onClose}
      onSuccess={props.onSuccess}
    />
  )
}

export default ReportStatusModal
