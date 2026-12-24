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
      toast.success('Report submitted successfully. Thank you for helping keep our community safe!')
      props.onSuccess()
    } catch (error) {
      setError(getErrorMessage(error))
    }
  }

  function handleClose() {
    if (!isPending) props.onClose()
  }

  return (
    <Modal isOpen onClose={handleClose} title={`Report a ${REPORT_KINDS[props.reportType].label}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Help us maintain a safe and accurate community by reporting inappropriate content. All
          reports are reviewed by our moderation team.
        </p>

        <Select
          label="Reason for reporting *"
          options={FLAG_REASON_OPTIONS}
          value={reason}
          onChange={setReason}
          aria-required
        />

        <div>
          <label htmlFor={descriptionId} className="mb-1 block text-sm font-medium">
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
          <p
            id={`${descriptionId}-count`}
            className="mt-1 text-xs text-gray-500 dark:text-gray-400"
          >
            {description.length}/{MAX_DESCRIPTION_LENGTH} characters
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400"
          >
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 pt-4">
          <Button variant="secondary" onClick={handleClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" isLoading={isPending}>
            Submit Report
          </Button>
        </div>
      </form>
    </Modal>
  )
}
