'use client'

import { type SubmitEvent, useId, useState } from 'react'
import { Button, Modal, Select, TextArea } from '@/components/ui'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ListingType } from '@/schemas/common'
import getErrorMessage from '@/utils/getErrorMessage'
import { ReportReason } from '@orm'
import { FLAG_REASON_OPTIONS, type FlagReason } from '../../shared/flag-reasons'

const MAX_DESCRIPTION_LENGTH = 1000

const titles: Record<ListingType, string> = {
  handheld: 'Report a Handheld Report',
  pc: 'Report a PC Report',
}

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
  const flagHandheldReport = api.listingReports.create.useMutation()
  const flagPcReport = api.pcListingReports.create.useMutation()

  const isPending = flagHandheldReport.isPending || flagPcReport.isPending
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
      if (props.reportType === 'pc') {
        await flagPcReport.mutateAsync({
          pcListingId: props.reportId,
          reason,
          description: details,
        })
      } else {
        await flagHandheldReport.mutateAsync({
          listingId: props.reportId,
          reason,
          description: details,
        })
      }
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
    <Modal isOpen onClose={handleClose} title={titles[props.reportType]}>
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
          <Button variant="outline" onClick={handleClose} disabled={isPending}>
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
