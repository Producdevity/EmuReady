'use client'

import { type PerformanceScale } from '@/app/admin/performance/types'
import { Modal } from '@/components/ui'
import { api } from '@/lib/api'
import { PerformanceScaleForm } from './PerformanceScaleForm'

export interface Props {
  isOpen: boolean
  onClose: () => void
  editId: number | null
  scale?: PerformanceScale
  onSuccess: () => void
}

function PerformanceScaleModal(props: Props) {
  const createPerformanceScale = api.performanceScales.create.useMutation()
  const updatePerformanceScale = api.performanceScales.update.useMutation()
  const isPending = createPerformanceScale.isPending || updatePerformanceScale.isPending
  function closeModal() {
    if (!isPending) props.onClose()
  }
  return (
    <Modal
      isOpen={props.isOpen}
      onClose={closeModal}
      isBusy={isPending}
      title={props.editId ? 'Edit Performance Scale' : 'Add Performance Scale'}
      closeOnBackdropClick={false}
      size="md"
    >
      <PerformanceScaleForm
        key={`${props.isOpen}:${props.editId ?? 'new'}`}
        editId={props.editId}
        scale={props.scale}
        onClose={closeModal}
        onSuccess={props.onSuccess}
        createPerformanceScale={createPerformanceScale}
        updatePerformanceScale={updatePerformanceScale}
      />
    </Modal>
  )
}

export default PerformanceScaleModal
