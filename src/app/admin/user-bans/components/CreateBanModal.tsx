'use client'

import { api } from '@/lib/api'
import { CreateBanForm } from './CreateBanForm'

export interface Props {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  userId?: string
}

function CreateBanModal(props: Props) {
  const mutation = api.userBans.create.useMutation()
  function closeModal() {
    if (!mutation.isPending) props.onClose()
  }
  return (
    <CreateBanForm
      key={`${props.isOpen}:${props.userId ?? 'search'}`}
      {...props}
      onClose={closeModal}
      mutation={mutation}
    />
  )
}

export default CreateBanModal
