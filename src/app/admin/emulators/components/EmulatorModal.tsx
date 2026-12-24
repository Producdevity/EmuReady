'use client'

import { useId, useState, type SubmitEvent } from 'react'
import { Button, Input, Modal } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'

interface Props {
  editId: string | null
  emulatorName: string
  onClose: () => void
  onSuccess: () => void
}

function EmulatorModal(props: Props) {
  const id = useId()
  const [name, setName] = useState(props.emulatorName)
  const createEmulator = api.emulators.create.useMutation({
    onSuccess: () => handleSaved('Emulator created!'),
  })
  const updateEmulator = api.emulators.update.useMutation({
    onSuccess: () => handleSaved('Emulator updated!'),
  })
  const isPending = createEmulator.isPending || updateEmulator.isPending
  const error = createEmulator.error ?? updateEmulator.error

  function handleSaved(message: string) {
    toast.success(message)
    props.onSuccess()
  }

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    if (props.editId) updateEmulator.mutate({ id: props.editId, name })
    else createEmulator.mutate({ name })
  }

  return (
    <Modal
      isOpen
      onClose={props.onClose}
      title={props.editId ? 'Edit Emulator' : 'Add Emulator'}
      isBusy={isPending}
      closeOnBackdropClick={false}
    >
      <form onSubmit={handleSubmit}>
        <fieldset disabled={isPending} className="min-w-0 space-y-6">
          <div className="space-y-2">
            <label htmlFor={id} className="block text-sm font-medium">
              Name
            </label>
            <Input
              id={id}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${id}-error` : undefined}
            />
            {error && (
              <p id={`${id}-error`} role="alert" className="text-sm text-red-600 dark:text-red-400">
                {getErrorMessage(error, 'Failed to save emulator.')}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={props.onClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isPending}>
              {props.editId ? 'Save' : 'Create'}
            </Button>
          </div>
        </fieldset>
      </form>
    </Modal>
  )
}

export default EmulatorModal
