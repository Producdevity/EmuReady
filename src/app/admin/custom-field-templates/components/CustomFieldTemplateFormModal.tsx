'use client'

import { Modal } from '@/components/ui'
import { api } from '@/lib/api'
import { TemplateSession } from './TemplateSession'

export interface Props {
  templateIdToEdit?: string | null
  isOpen: boolean
  onClose: () => void
}

function CustomFieldTemplateFormModal(props: Props) {
  const createMutation = api.customFieldTemplates.create.useMutation()
  const updateMutation = api.customFieldTemplates.update.useMutation()
  const isPending = createMutation.isPending || updateMutation.isPending
  function closeModal() {
    if (!isPending) props.onClose()
  }
  return (
    <Modal
      isOpen={props.isOpen}
      onClose={closeModal}
      isBusy={isPending}
      title={props.templateIdToEdit ? 'Edit Template' : 'Create Template'}
      closeOnBackdropClick={false}
      closeOnEscape={false}
      size="3xl"
    >
      {props.isOpen && (
        <TemplateSession
          key={props.templateIdToEdit ?? 'new'}
          templateIdToEdit={props.templateIdToEdit}
          onClose={closeModal}
          createMutation={createMutation}
          updateMutation={updateMutation}
        />
      )}
    </Modal>
  )
}

export default CustomFieldTemplateFormModal
