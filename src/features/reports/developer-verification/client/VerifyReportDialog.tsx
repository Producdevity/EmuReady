'use client'

import { useId, useState } from 'react'
import { Button, Modal, TextArea } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { type ListingType } from '@/schemas/common'

const NOTES_MAX_LENGTH = 500

interface Props {
  reportType: ListingType
  isVerifying: boolean
  onClose: () => void
  onVerify: (notes: string | undefined) => void
}

/** Mount it only while it is open, so it starts with an empty note. */
export function VerifyReportDialog(props: Props) {
  const notesId = useId()
  const [notes, setNotes] = useState('')

  return (
    <Modal
      isOpen
      onClose={props.onClose}
      title="Verify report"
      description={`As a verified developer for this emulator, you can verify that this ${REPORT_KINDS[props.reportType].noun} is accurate.`}
      isBusy={props.isVerifying}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          props.onVerify(notes.trim() || undefined)
        }}
      >
        <label htmlFor={notesId} className="mb-2 block font-medium">
          Notes (optional)
        </label>
        <TextArea
          id={notesId}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={NOTES_MAX_LENGTH}
          rows={3}
          placeholder="Notes about this verification"
          aria-describedby={`${notesId}-count`}
        />
        <p id={`${notesId}-count`} className="mt-2 text-sm text-soft">
          {notes.length}/{NOTES_MAX_LENGTH} characters
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <Button variant="secondary" onClick={props.onClose} disabled={props.isVerifying}>
            Cancel
          </Button>
          <Button type="submit" isLoading={props.isVerifying}>
            Verify report
          </Button>
        </div>
      </form>
    </Modal>
  )
}
