'use client'

import { Modal } from '@/components/ui'
import { api } from '@/lib/api'
import { type CustomFieldCategory } from '@orm'
import { CategoryForm } from './CategoryForm'

export interface Props {
  emulatorId: string
  categoryToEdit?: CustomFieldCategory | null
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export default function CategoryFormModal(props: Props) {
  const createMutation = api.customFieldCategories.create.useMutation()
  const updateMutation = api.customFieldCategories.update.useMutation()
  const isPending = createMutation.isPending || updateMutation.isPending
  function closeModal() {
    if (!isPending) props.onClose()
  }
  return (
    <Modal
      isOpen={props.isOpen}
      onClose={closeModal}
      isBusy={isPending}
      title={props.categoryToEdit ? 'Edit Category' : 'Create Category'}
    >
      <CategoryForm
        key={`${props.isOpen}:${props.emulatorId}:${props.categoryToEdit?.id ?? 'new'}`}
        emulatorId={props.emulatorId}
        categoryToEdit={props.categoryToEdit}
        onClose={closeModal}
        onSuccess={props.onSuccess}
        createMutation={createMutation}
        updateMutation={updateMutation}
      />
    </Modal>
  )
}
