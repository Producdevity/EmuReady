'use client'

import { type SubmitEvent, useId, useRef, useState } from 'react'
import { Button, Field, getFieldControlProps, Modal, Select, TextArea } from '@/components/ui'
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
  const [isDescriptionMissing, setIsDescriptionMissing] = useState(false)
  const descriptionRef = useRef<HTMLTextAreaElement>(null)
  const router = props.reportType === 'handheld' ? api.listingReports : api.pcListingReports
  const flagMutation = router.create.useMutation()

  const isPending = flagMutation.isPending
  const isDescriptionRequired = reason === ReportReason.OTHER
  const descriptionError =
    isDescriptionMissing && isDescriptionRequired && !description.trim()
      ? 'Please describe the problem when you choose "Other".'
      : undefined
  const hint = `${description.length}/${MAX_DESCRIPTION_LENGTH} characters`

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    setError('')

    const details = description.trim() || undefined
    if (isDescriptionRequired && !details) {
      setIsDescriptionMissing(true)
      descriptionRef.current?.focus()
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

        <Select label="Reason" options={FLAG_REASON_OPTIONS} value={reason} onChange={setReason} />

        <Field
          id={descriptionId}
          label="Additional details"
          note={isDescriptionRequired ? 'required' : 'optional'}
          hint={hint}
          error={descriptionError}
        >
          <TextArea
            ref={descriptionRef}
            {...getFieldControlProps({
              id: descriptionId,
              isRequired: isDescriptionRequired,
              hint,
              error: descriptionError,
            })}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What should the moderators know about this report?"
            rows={4}
            maxLength={MAX_DESCRIPTION_LENGTH}
          />
        </Field>

        {error && (
          <p role="alert" className="font-medium text-danger">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-3 pt-4">
          <Button variant="secondary" onClick={handleClose} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isPending}>
            Flag report
          </Button>
        </div>
      </form>
    </Modal>
  )
}
