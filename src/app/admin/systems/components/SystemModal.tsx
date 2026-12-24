'use client'

import { Modal } from '@/components/ui'
import { api } from '@/lib/api'
import { SystemForm } from './SystemForm'

export interface Props {
  isOpen: boolean
  onClose: () => void
  editId: string | null
  systemName: string
  systemKey: string
  onSuccess: () => void
}

function SystemModal(props: Props) {
  const createSystem = api.systems.create.useMutation()
  const updateSystem = api.systems.update.useMutation()
  const isPending = createSystem.isPending || updateSystem.isPending
  function closeModal() {
    if (!isPending) props.onClose()
  }
  return (
    <Modal
      isOpen={props.isOpen}
      onClose={closeModal}
      isBusy={isPending}
      title={props.editId ? 'Edit System' : 'Add System'}
      closeOnEscape={false}
      closeOnBackdropClick={false}
      size="md"
    >
      <SystemForm
        key={`${props.isOpen}:${props.editId ?? 'new'}`}
        editId={props.editId}
        systemName={props.systemName}
        systemKey={props.systemKey}
        onClose={closeModal}
        onSuccess={props.onSuccess}
        createSystem={createSystem}
        updateSystem={updateSystem}
      />
    </Modal>
  )
}

export default SystemModal
