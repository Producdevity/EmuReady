'use client'

import { useRef, useEffect, useState, type SubmitEvent } from 'react'
import { Modal, Autocomplete, TextArea, Button } from '@/components/ui'
import { useEmulatorOptions } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { type api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import {
  type Props as EditVerifiedDeveloperModalProps,
  type VerifiedDeveloper,
} from './EditVerifiedDeveloperModal'

type Props = Omit<EditVerifiedDeveloperModalProps, 'verifiedDeveloper'> & {
  verifiedDeveloper: VerifiedDeveloper
  mutation: ReturnType<typeof api.verifiedDevelopers.updateVerifiedDeveloper.useMutation>
}

export function VerifiedDeveloperForm(props: Props) {
  const active = useRef(false)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
    }
  }, [])
  const [emulatorId, setEmulatorId] = useState(props.verifiedDeveloper.emulatorId)
  const [notes, setNotes] = useState(props.verifiedDeveloper.notes ?? '')
  const [error, setError] = useState('')

  const emulatorOptions = useEmulatorOptions()

  const updateVerifiedDeveloperMutation = props.mutation

  const handleSubmit = async (ev: SubmitEvent) => {
    ev.preventDefault()
    if (updateVerifiedDeveloperMutation.isPending) return
    setError('')

    if (!emulatorId) {
      setError('Please select an emulator')
      return
    }

    try {
      await updateVerifiedDeveloperMutation.mutateAsync({
        id: props.verifiedDeveloper.id,
        emulatorId,
        notes: notes || null,
      })

      toast.success('Verified developer updated successfully!')
      props.onSuccess()
      if (active.current) props.onClose()
    } catch (err) {
      const errorMessage = getErrorMessage(err)
      if (active.current) setError(errorMessage)
      toast.error(`Failed to update verified developer: ${errorMessage}`)
    }
  }

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      isBusy={updateVerifiedDeveloperMutation.isPending}
      title="Edit Verified Developer"
      size="md"
      closeOnBackdropClick={false}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <dl>
          <dt className="block mb-2 font-medium text-gray-700 dark:text-gray-300">Developer</dt>
          <dd className="p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
            <div className="text-sm font-medium text-gray-900 dark:text-white">
              {props.verifiedDeveloper.user.name || props.verifiedDeveloper.user.email}
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {props.verifiedDeveloper.user.email}
            </div>
          </dd>
        </dl>

        <div>
          <Autocomplete
            label="Emulator"
            value={emulatorId}
            onChange={(value) => setEmulatorId(value ?? '')}
            options={emulatorOptions}
            selectedOption={props.verifiedDeveloper.emulator}
            placeholder="Select an emulator..."
            searchPlaceholder="Search emulators..."
            aria-required
          />
        </div>

        <div>
          <label
            htmlFor="notes"
            className="block mb-2 font-medium text-gray-700 dark:text-gray-300"
          >
            Notes (Optional)
          </label>
          <TextArea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes about this verification..."
            rows={3}
          />
        </div>

        {error && (
          <div className="text-red-500 text-sm bg-red-50 dark:bg-red-900/20 p-3 rounded">
            {error}
          </div>
        )}

        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200 dark:border-gray-700">
          <Button
            type="button"
            variant="secondary"
            onClick={props.onClose}
            disabled={updateVerifiedDeveloperMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={updateVerifiedDeveloperMutation.isPending}
            disabled={updateVerifiedDeveloperMutation.isPending}
          >
            Update
          </Button>
        </div>
      </form>
    </Modal>
  )
}
