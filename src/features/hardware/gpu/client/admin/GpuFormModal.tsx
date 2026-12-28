'use client'

import { Modal } from '@/components/ui'
import { type GpuDetail } from '@/features/hardware/gpu/shared/gpu.types'
import { GpuForm } from './GpuForm'

interface Props {
  isOpen: boolean
  onClose: () => void
  gpuData: GpuDetail | null
  onSuccess: () => void
}

export function GpuFormModal(props: Props) {
  const formKey = props.gpuData?.id ?? 'new'

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      title={props.gpuData ? 'Edit GPU' : 'Add GPU'}
      closeOnEscape={false}
      closeOnBackdropClick={false}
      size="md"
    >
      <GpuForm
        key={formKey}
        gpuData={props.gpuData}
        onClose={props.onClose}
        onSuccess={props.onSuccess}
      />
    </Modal>
  )
}
