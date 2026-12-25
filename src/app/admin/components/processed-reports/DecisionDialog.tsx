import { useState } from 'react'
import { FormDialog, PlainDetails, StatusBadge } from '@/components/admin'
import { DetailRow, FormField, TextArea } from '@/components/ui'
import { ApprovalStatus } from '@orm'

const COPY: Record<ApprovalStatus, { title: string; submit: string }> = {
  [ApprovalStatus.PENDING]: { title: 'Return to pending?', submit: 'Return to pending' },
  [ApprovalStatus.APPROVED]: { title: 'Change the decision?', submit: 'Approve report' },
  [ApprovalStatus.REJECTED]: { title: 'Change the decision?', submit: 'Reject report' },
}

interface Props {
  report: {
    status: ApprovalStatus
    processedNotes: string | null
    processedByUser: { name: string | null } | null
    game: { title: string }
  }
  newStatus: ApprovalStatus
  isSaving: boolean
  onClose: () => void
  onSubmit: (notes: string | undefined) => void
}

export function DecisionDialog(props: Props) {
  const { report, newStatus } = props
  const [notes, setNotes] = useState(report.processedNotes ?? '')
  const copy = COPY[newStatus]
  const isReturning = newStatus === ApprovalStatus.PENDING

  return (
    <FormDialog
      title={copy.title}
      description={report.game.title}
      submitLabel={copy.submit}
      submitVariant={newStatus === ApprovalStatus.REJECTED ? 'danger' : 'primary'}
      isSaving={props.isSaving}
      onClose={props.onClose}
      onSubmit={() => props.onSubmit(notes.trim() || undefined)}
    >
      <PlainDetails>
        <DetailRow label="Now">
          <StatusBadge status={report.status} />
        </DetailRow>
        <DetailRow label="New">
          <StatusBadge status={newStatus} />
        </DetailRow>
      </PlainDetails>
      {isReturning ? (
        <p>The report goes back to the approvals. Its decision, date and note are cleared.</p>
      ) : (
        <FormField
          label="Note, optional"
          hint={
            report.processedNotes
              ? `${report.processedByUser?.name ?? 'Someone else'} wrote this note. Your text replaces it.`
              : undefined
          }
        >
          {(control) => (
            <TextArea
              {...control}
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          )}
        </FormField>
      )}
    </FormDialog>
  )
}
