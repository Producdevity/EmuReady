'use client'

import { type SubmitEvent, useId, useState } from 'react'
import { Button, Modal, Select, TextArea } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { FLAG_REASON_OPTIONS, type FlagReason } from '@/features/reports/flag/shared/flag-reasons'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'
import getErrorMessage from '@/utils/getErrorMessage'
import { ReportReason } from '@orm'

const MAX_DESCRIPTION_LENGTH = 1000

interface Props {
  reportType: ListingType
  reportId: string
  onClose: () => void
  onSuccess: () => void
}

export function FlagReportDialog(props: Props) {
  const descriptionId = useId()
  const [reason, setReason] = useState<FlagReason>(ReportReason.SPAM)
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const router = props.reportType === 'handheld' ? api.listingReports : api.pcListingReports
  const flagMutation = router.create.useMutation()

  const isPending = flagMutation.isPending
  const isDescriptionRequired = reason === ReportReason.OTHER

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    setError('')

    const details = description.trim() || undefined
    if (isDescriptionRequired && !details) {
      setError('Please describe the problem when you choose "Other".')
      return
    }

    try {
      await flagMutation.mutateAsync({
        reportId: props.reportId,
        reason,
        description: details,
      })
      trackEvent('report_flag', { report_type: props.reportType, flag_reason: reason })
      toast.success('Report flagged. The moderators will look at it.')
      props.onSuccess()
    } catch (error) {
      setError(getErrorMessage(error))
    }
  }

  function handleClose() {
    if (!isPending) props.onClose()
  }

  return (
    <Modal isOpen onClose={handleClose} title={`Flag this ${REPORT_KINDS[props.reportType].label}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-soft">The moderators will look at it.</p>

        <Select
          label="Reason *"
          options={FLAG_REASON_OPTIONS}
          value={reason}
          onChange={setReason}
          aria-required
        />

        <div>
          <label htmlFor={descriptionId} className="mb-2 block font-medium">
            {isDescriptionRequired ? 'Additional details *' : 'Additional details'}
          </label>
          <TextArea
            id={descriptionId}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What should the moderators know about this report?"
            rows={4}
            maxLength={MAX_DESCRIPTION_LENGTH}
            required={isDescriptionRequired}
            aria-describedby={`${descriptionId}-count`}
          />
          <p id={`${descriptionId}-count`} className="mt-2 text-sm text-soft">
            {description.length}/{MAX_DESCRIPTION_LENGTH} characters
          </p>
        </div>

        {error && (
          <p role="alert" className="font-medium text-danger">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 pt-4">
          <Button variant="secondary" onClick={handleClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" isLoading={isPending}>
            Flag report
          </Button>
        </div>
      </form>
    </Modal>
  )
}
