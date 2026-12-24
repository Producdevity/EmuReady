'use client'

import { Modal } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'
import { DeviceModalForm } from './DeviceModalForm'

export type DeviceData = RouterOutput['devices']['get']['devices'][number]

interface Props {
  isOpen: boolean
  onClose: () => void
  editId: string | null
  deviceData: DeviceData | null
  onSuccess: () => void
}

function DeviceModal(props: Props) {
  const formKey = [
    props.isOpen ? 'open' : 'closed',
    props.editId ?? 'new',
    props.deviceData?.id ?? 'no-device',
  ].join(':')

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      title={props.editId ? 'Edit Device' : 'Add Device'}
      closeOnEscape={false}
      closeOnBackdropClick={false}
      size="md"
    >
      <DeviceModalForm
        key={formKey}
        editId={props.editId}
        deviceData={props.deviceData}
        onClose={props.onClose}
        onSuccess={props.onSuccess}
      />
    </Modal>
  )
}

export default DeviceModal
