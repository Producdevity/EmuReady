'use client'

import { Modal } from '@/components/ui'
import { api } from '@/lib/api'
import { BrandForm } from './BrandForm'

export interface Props {
  isOpen: boolean
  onClose: () => void
  editId: string | null
  brandName: string
  onSuccess: () => void
}

function BrandModal(props: Props) {
  const createBrand = api.deviceBrands.create.useMutation()
  const updateBrand = api.deviceBrands.update.useMutation()
  const isPending = createBrand.isPending || updateBrand.isPending
  function closeModal() {
    if (!isPending) props.onClose()
  }
  return (
    <Modal
      isOpen={props.isOpen}
      onClose={closeModal}
      isBusy={isPending}
      title={props.editId ? 'Edit Brand' : 'Add Brand'}
      closeOnBackdropClick={false}
      size="md"
    >
      <BrandForm
        key={`${props.isOpen}:${props.editId ?? 'new'}`}
        editId={props.editId}
        brandName={props.brandName}
        onClose={closeModal}
        onSuccess={props.onSuccess}
        createBrand={createBrand}
        updateBrand={updateBrand}
      />
    </Modal>
  )
}

export default BrandModal
