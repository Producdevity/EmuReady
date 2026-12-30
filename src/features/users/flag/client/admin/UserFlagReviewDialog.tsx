'use client'

import { type SubmitEvent, useState } from 'react'
import { Button, FormField, Modal, Select, TextArea } from '@/components/ui'
import { USER_FLAG_REASONS } from '@/features/users/flag/client/flag-reasons'
import { FLAG_TEXT_LIMIT } from '@/features/users/flag/shared/user-flag.schemas'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { ReportStatus } from '@orm'

interface Props {
  flag: RouterOutput['userFlags']['get']['flags'][number]
  onClose: () => void
}

const choices = [
  { value: ReportStatus.UNDER_REVIEW, label: 'Under review' },
  { value: ReportStatus.RESOLVED, label: 'Resolved' },
  { value: ReportStatus.DISMISSED, label: 'Dismissed' },
]

export function UserFlagReviewDialog(props: Props) {
  const { flag, onClose } = props
  const [status, setStatus] = useState<(typeof choices)[number]['value']>(ReportStatus.UNDER_REVIEW)
  const [reviewNotes, setReviewNotes] = useState(flag.reviewNotes ?? '')
  const utils = api.useUtils()
  const update = api.userFlags.updateStatus.useMutation({
    onSuccess: async () => {
      await utils.userFlags.invalidate()
      onClose()
    },
  })

  function submit(event: SubmitEvent) {
    event.preventDefault()
    update.mutate({ id: flag.id, status, reviewNotes: reviewNotes.trim() })
  }

  return (
    <Modal
      title="Review user flag"
      isOpen
      onClose={() => {
        if (!update.isPending) onClose()
      }}
    >
      <form className="space-y-4" onSubmit={submit}>
        <p>
          <strong>{flag.user.name || flag.user.id}</strong> · {USER_FLAG_REASONS[flag.reason]}
        </p>
        {flag.description && (
          <p className="whitespace-pre-wrap wrap-anywhere text-sm">{flag.description}</p>
        )}
        <Select label="New status" options={choices} value={status} onChange={setStatus} />
        <FormField label="Review notes">
          {(control) => (
            <TextArea
              {...control}
              rows={4}
              maxLength={FLAG_TEXT_LIMIT}
              value={reviewNotes}
              onChange={(event) => setReviewNotes(event.target.value)}
            />
          )}
        </FormField>
        {update.error && (
          <p role="alert" className="text-sm text-danger">
            {getErrorMessage(update.error)}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose} disabled={update.isPending}>
            Cancel
          </Button>
          <Button type="submit" isLoading={update.isPending}>
            Save review
          </Button>
        </div>
      </form>
    </Modal>
  )
}
