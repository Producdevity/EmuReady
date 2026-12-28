'use client'

import { Modal } from '@/components/ui'
import { api } from '@/lib/api'
import { VerifyDeveloperForm } from './VerifyDeveloperForm'

export interface Props {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

function VerifyDeveloperModal(props: Props) {
  const mutation = api.verifiedDevelopers.verifyDeveloper.useMutation()
  function closeModal() {
    if (!mutation.isPending) props.onClose()
  }
  return (
    <Modal
      isOpen={props.isOpen}
      onClose={closeModal}
      isBusy={mutation.isPending}
      title="Verify Developer"
      size="md"
      closeOnBackdropClick={false}
    >
      <VerifyDeveloperForm
        key={String(props.isOpen)}
        onClose={closeModal}
        onSuccess={props.onSuccess}
        mutation={mutation}
      />
    </Modal>
  )
}

export default VerifyDeveloperModal
