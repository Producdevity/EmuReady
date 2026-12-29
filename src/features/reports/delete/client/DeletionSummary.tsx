import { LocalizedDate } from '@/components/ui'
import { REPORT_DELETION_REASON_LABELS } from '@/data/report-deletion-reasons'
import { type ReportDeletion } from '@/features/reports/shared/report-deletion.schemas'

interface Props {
  deletion: ReportDeletion
}

export function DeletionSummary(props: Props) {
  const deletion = props.deletion

  return (
    <div className="space-y-0.5 text-sm text-soft">
      <p className="font-medium text-ink">{REPORT_DELETION_REASON_LABELS[deletion.reason]}</p>
      <p>
        By {deletion.deletedBy?.name ?? 'a former member'},{' '}
        <LocalizedDate date={deletion.deletedAt} format="timeAgo" />
      </p>
      {deletion.note && <p className="break-words whitespace-pre-line">Note: {deletion.note}</p>}
      <p>
        Will be erased on <LocalizedDate date={deletion.erasedAt} format="date" />
      </p>
    </div>
  )
}
