'use client'

import { useId, useState } from 'react'
import { Button, Modal, Select, TextArea } from '@/components/ui'
import { REPORT_DELETION_REASON_OPTIONS } from '@/data/report-deletion-reasons'
import { DELETION_NOTE_MAX_LENGTH } from '@/features/reports/delete/shared/report-delete.schemas'
import { DELETED_REPORT_RETENTION_DAYS } from '@/features/reports/shared/report-retention'
import { type ReportDeletionReason } from '@orm'

export interface NamedReport {
  game: { title: string }
  emulator: { name: string }
  author: { name: string | null } | null
}

interface Props {
  report: NamedReport
  isAuthorNotified: boolean
  isDeleting: boolean
  onClose: () => void
  onDelete: (details: { reason: ReportDeletionReason; note: string }) => void
}

/** Mount it only while it is open, so every report starts with an empty form. */
export function DeleteReportDialog(props: Props) {
  const noteId = useId()
  const reasonHintId = useId()
  const [reason, setReason] = useState<ReportDeletionReason | ''>('')
  const [note, setNote] = useState('')

  return (
    <Modal
      isOpen
      onClose={props.onClose}
      title="Delete Compatibility Report"
      description={`The report will be removed from the site. You can restore it within ${DELETED_REPORT_RETENTION_DAYS} days.`}
      isBusy={props.isDeleting}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (reason) props.onDelete({ reason, note })
        }}
      >
        <p className="text-sm text-gray-700 dark:text-gray-300">
          <strong className="font-semibold">{props.report.game.title}</strong> on{' '}
          {props.report.emulator.name}, by {props.report.author?.name ?? 'an unknown author'}
        </p>
        <div>
          <Select
            label="Reason"
            options={REPORT_DELETION_REASON_OPTIONS}
            value={reason}
            onChange={setReason}
            placeholder="Choose a reason"
            aria-describedby={props.isAuthorNotified ? reasonHintId : undefined}
            required
          />
          {props.isAuthorNotified && (
            <p id={reasonHintId} className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              The author gets a notification with this reason.
            </p>
          )}
        </div>
        <div>
          <label
            htmlFor={noteId}
            className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Private note (optional)
          </label>
          <TextArea
            id={noteId}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={DELETION_NOTE_MAX_LENGTH}
            rows={3}
            placeholder="Only staff can read this"
          />
        </div>
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={props.onClose} disabled={props.isDeleting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="destructive"
            disabled={!reason || props.isDeleting}
            isLoading={props.isDeleting}
          >
            Delete
          </Button>
        </div>
      </form>
    </Modal>
  )
}
