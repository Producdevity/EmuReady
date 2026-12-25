'use client'

import { type SubmitEvent, useId, useState } from 'react'
import { Button, Input, Modal } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'

const MIN_ORDER_ID_LENGTH = 10

interface Props {
  onClose: () => void
}

export function VerifyPlayPurchaseDialog(props: Props) {
  const fieldId = useId()
  const [orderId, setOrderId] = useState('')
  const utils = api.useUtils()
  const claim = api.entitlements.claimPlayOrder.useMutation({
    onSuccess: async () => {
      await utils.entitlements.getMy.invalidate()
      toast.success('Purchase verified')
      props.onClose()
    },
  })
  const hintId = `${fieldId}-hint`
  const errorId = `${fieldId}-error`

  function submit(event: SubmitEvent) {
    event.preventDefault()
    claim.mutate({ orderId: orderId.trim() })
  }

  return (
    <Modal
      isOpen
      isBusy={claim.isPending}
      onClose={props.onClose}
      title="Verify Google Play purchase"
    >
      <form onSubmit={submit}>
        <label htmlFor={fieldId} className="font-semibold">
          Order number
        </label>
        <Input
          id={fieldId}
          value={orderId}
          onChange={(event) => setOrderId(event.target.value)}
          placeholder="GPA.0000-0000-0000-00000"
          autoComplete="off"
          required
          minLength={MIN_ORDER_ID_LENGTH}
          aria-invalid={claim.isError}
          aria-describedby={claim.isError ? `${hintId} ${errorId}` : hintId}
          className="mt-2"
        />
        <p id={hintId} className="mt-2 text-sm text-soft">
          In the email from Google Play. At least {MIN_ORDER_ID_LENGTH} characters.
        </p>
        {claim.isError && (
          <p id={errorId} role="alert" className="mt-2 text-sm text-danger">
            {getErrorMessage(claim.error, 'The purchase could not be verified')}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="secondary" disabled={claim.isPending} onClick={props.onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={claim.isPending}>
            Verify purchase
          </Button>
        </div>
      </form>
    </Modal>
  )
}
