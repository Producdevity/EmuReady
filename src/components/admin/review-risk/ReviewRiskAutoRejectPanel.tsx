import { ShieldAlert } from 'lucide-react'
import { AdminNotice } from '@/components/admin/AdminNotice'
import { Button } from '@/components/ui'
import { formatCountLabel } from '@/utils/text'

interface Props {
  reportLabel: 'handheld' | 'PC'
  eligibleCount: number | undefined
  reviewRiskQueueCount: number | undefined
  isCountLoading: boolean
  hasCountError: boolean
  isSubmitting: boolean
  onAutoReject: () => void
}

export function ReviewRiskAutoRejectPanel(props: Props) {
  const noun = `${props.reportLabel} report`
  const eligibleCount = props.eligibleCount ?? 0
  const canReject = !props.isCountLoading && !props.hasCountError && eligibleCount > 0
  const status = props.hasCountError
    ? 'The number of matching reports could not be loaded.'
    : props.isCountLoading
      ? 'Counting matching reports.'
      : `${eligibleCount} of ${formatCountLabel(noun, props.reviewRiskQueueCount ?? 0)} with a warning match.`

  return (
    <AdminNotice
      icon={ShieldAlert}
      tone="warning"
      title="Reject reports with a high risk"
      className="mb-4.5"
      action={
        <Button
          variant="danger"
          size="sm"
          onClick={props.onAutoReject}
          disabled={!canReject}
          isLoading={props.isSubmitting}
        >
          {eligibleCount > 0 ? `Reject ${formatCountLabel('report', eligibleCount)}` : 'No matches'}
        </Button>
      }
    >
      <p>
        A high author risk, or a high submission risk with at least one author warning. The reason
        is written for each report.
      </p>
      <p className="mt-1 font-medium">{status}</p>
    </AdminNotice>
  )
}
