'use client'

import { Search, ShieldPlus } from 'lucide-react'
import { type SubmitEvent, useId, useState } from 'react'
import {
  Autocomplete,
  Button,
  Input,
  Modal,
  Select,
  type SelectChoice,
  TextArea,
} from '@/components/ui'
import { useUserOptions } from '@/features/users/client/hooks/useUserOptions'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { EntitlementSource } from '@orm'

const SOURCES: SelectChoice<EntitlementSource>[] = [
  { value: EntitlementSource.PLAY, label: 'Google Play' },
  { value: EntitlementSource.PATREON, label: 'Patreon' },
  { value: EntitlementSource.MANUAL, label: 'Manual' },
]

const LABEL_CLASS_NAME = 'mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300'

interface Props {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export default function GrantEntitlementModal(props: Props) {
  const utils = api.useUtils()
  const fieldId = useId()
  const userOptions = useUserOptions()
  const [userId, setUserId] = useState<string | null>(null)
  const [source, setSource] = useState<EntitlementSource>(EntitlementSource.MANUAL)
  const [referenceId, setReferenceId] = useState('')
  const [notes, setNotes] = useState('')

  const grantMutation = api.adminEntitlements.grant.useMutation({
    onSuccess: async () => {
      toast.success('Entitlement granted')
      await utils.adminEntitlements.list.invalidate()
      props.onSuccess()
      handleClose()
    },
    onError: () => toast.error('Failed to grant entitlement'),
  })

  const handleSubmit = async (ev: SubmitEvent) => {
    ev.preventDefault()
    if (!userId) return toast.error('Select a user')
    await grantMutation.mutateAsync({
      userId,
      source,
      referenceId: referenceId || undefined,
      notes: notes || undefined,
    })
  }

  const handleClose = () => {
    setUserId(null)
    setSource(EntitlementSource.MANUAL)
    setReferenceId('')
    setNotes('')
    props.onClose()
  }

  return (
    <Modal isOpen={props.isOpen} onClose={handleClose} title="Grant Entitlement" size="lg">
      <form className="space-y-4" onSubmit={handleSubmit}>
        <Autocomplete
          label="User"
          options={userOptions}
          value={userId}
          onChange={setUserId}
          placeholder="Search users by name or email..."
          leftIcon={<Search className="size-4" />}
          aria-required
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Select label="Source" options={SOURCES} value={source} onChange={setSource} />
          <div className="sm:col-span-2">
            <label htmlFor={`${fieldId}-reference`} className={LABEL_CLASS_NAME}>
              Reference (optional)
            </label>
            <Input
              id={`${fieldId}-reference`}
              value={referenceId}
              onChange={(ev) => setReferenceId(ev.target.value)}
              placeholder="GPA.* or transaction id"
            />
          </div>
        </div>

        <div>
          <label htmlFor={`${fieldId}-notes`} className={LABEL_CLASS_NAME}>
            Notes (optional)
          </label>
          <TextArea
            id={`${fieldId}-notes`}
            rows={3}
            value={notes}
            onChange={(ev) => setNotes(ev.target.value)}
            placeholder="Internal notes"
          />
        </div>

        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={handleClose} type="button">
            Cancel
          </Button>
          <Button type="submit" isLoading={grantMutation.isPending} icon={ShieldPlus}>
            Grant
          </Button>
        </div>
      </form>
    </Modal>
  )
}
