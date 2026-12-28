'use client'

import { Modal } from '@/components/ui'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { SocForm } from './SocForm'

type SocData = RouterOutput['socs']['get']['socs'][number]

export interface Props {
  isOpen: boolean
  onClose: () => void
  editId: string | null
  socData: SocData | null
  onSuccess: () => void
}

function SocModal(props: Props) {
  const createSoC = api.socs.create.useMutation()
  const updateSoC = api.socs.update.useMutation()
  const isPending = createSoC.isPending || updateSoC.isPending
  function closeModal() {
    if (!isPending) props.onClose()
  }
  return (
    <Modal
      isOpen={props.isOpen}
      onClose={closeModal}
      isBusy={isPending}
      title={props.editId ? 'Edit SoC' : 'Add SoC'}
      closeOnEscape={false}
      closeOnBackdropClick={false}
      size="lg"
    >
      <SocForm
        key={`${props.isOpen}:${props.editId ?? 'new'}`}
        onClose={closeModal}
        createSoC={createSoC}
        updateSoC={updateSoC}
        editId={props.editId}
        socData={props.socData}
        onSuccess={props.onSuccess}
      />
    </Modal>
  )
}

export default SocModal
