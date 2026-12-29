'use client'

import { type SubmitEvent, useId, useState } from 'react'
import { Button, Modal, Select, TextArea } from '@/components/ui'
import {
  CreateUserFlagSchema,
  FLAG_TEXT_LIMIT,
} from '@/features/users/flag/shared/user-flag.schemas'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { UserFlagReason } from '@orm'
import { USER_FLAG_OPTIONS } from './flag-reasons'

interface Props {
  userId: string
  userName: string | null
  onClose: () => void
}

export function FlagUserDialog(props: Props) {
  const id = useId()
  const [reason, setReason] = useState<UserFlagReason>(UserFlagReason.SPAM)
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const utils = api.useUtils()
  const flag = api.userFlags.create.useMutation({
    onSuccess: () => utils.userFlags.invalidate(),
  })
  const required = reason === UserFlagReason.OTHER

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    const result = CreateUserFlagSchema.safeParse({
      userId: props.userId,
      reason,
      description: description || undefined,
    })
    if (!result.success) {
      setError(result.error.issues[0].message)
      return
    }
    setError('')
    try {
      await flag.mutateAsync(result.data)
      toast.success('User flagged for review.')
      props.onClose()
    } catch (error) {
      setError(getErrorMessage(error))
    }
  }

  return (
    <Modal
      isOpen
      title="Flag user"
      onClose={() => {
        if (!flag.isPending) props.onClose()
      }}
    >
      <form className="space-y-4" onSubmit={submit}>
        <p className="text-sm">Why are you flagging {props.userName || 'this user'}?</p>
        <Select
          label="Reason"
          options={USER_FLAG_OPTIONS}
          value={reason}
          onChange={setReason}
          required
        />
        <div>
          <label htmlFor={id} className="mb-1 block text-sm font-medium">
            {required ? 'Additional details (required)' : 'Additional details'}
          </label>
          <TextArea
            id={id}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={4}
            maxLength={FLAG_TEXT_LIMIT}
            required={required}
            aria-describedby={`${id}-count`}
            placeholder="What should moderators know?"
          />
          <p id={`${id}-count`} className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {description.length}/{FLAG_TEXT_LIMIT} characters
          </p>
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={props.onClose} disabled={flag.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" isLoading={flag.isPending}>
            Submit flag
          </Button>
        </div>
      </form>
    </Modal>
  )
}
