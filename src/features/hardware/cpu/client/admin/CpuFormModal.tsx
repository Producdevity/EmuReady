'use client'

import { Modal } from '@/components/ui'
import { type CpuDetail } from '@/features/hardware/cpu/shared/cpu.types'
import { CpuForm } from './CpuForm'

interface Props {
  isOpen: boolean
  onClose: () => void
  cpuData: CpuDetail | null
  onSuccess: () => void
}

export function CpuFormModal(props: Props) {
  const formKey = props.cpuData?.id ?? 'new'

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      title={props.cpuData ? 'Edit CPU' : 'Add CPU'}
      closeOnEscape={false}
      closeOnBackdropClick={false}
      size="md"
    >
      <CpuForm
        key={formKey}
        cpuData={props.cpuData}
        onClose={props.onClose}
        onSuccess={props.onSuccess}
      />
    </Modal>
  )
}
