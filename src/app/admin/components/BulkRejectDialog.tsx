import { useState } from 'react'
import { FormDialog } from '@/components/admin'
import { RejectionNotesField } from '@/components/compatibility/review'
import { formatCountLabel } from '@/utils/text'

interface Props {
  count: number
  /** The word for one entry, for example "game". */
  noun: string
  isSaving: boolean
  onClose: () => void
  onReject: (notes: string | undefined) => void
}

export function BulkRejectDialog(props: Props) {
  const [notes, setNotes] = useState('')
  const label = `Reject ${formatCountLabel(props.noun, props.count)}`

  return (
    <FormDialog
      title={`${label}?`}
      submitLabel={label}
      submitVariant="danger"
      isSaving={props.isSaving}
      onClose={props.onClose}
      onSubmit={() => props.onReject(notes.trim() || undefined)}
    >
      <RejectionNotesField value={notes} onChange={setNotes} />
    </FormDialog>
  )
}
