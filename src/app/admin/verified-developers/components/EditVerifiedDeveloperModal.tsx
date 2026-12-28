'use client'

import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { VerifiedDeveloperForm } from './VerifiedDeveloperForm'

type VerifiedDeveloperRecord =
  RouterOutput['verifiedDevelopers']['getVerifiedDevelopers']['verifiedDevelopers'][number]

export type VerifiedDeveloper = Pick<VerifiedDeveloperRecord, 'id' | 'emulatorId' | 'notes'> & {
  emulator: Pick<VerifiedDeveloperRecord['emulator'], 'id' | 'name'>
  user: Pick<VerifiedDeveloperRecord['user'], 'name' | 'email'>
}

export interface Props {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  verifiedDeveloper: VerifiedDeveloper | null
}

function EditVerifiedDeveloperModal(props: Props) {
  const mutation = api.verifiedDevelopers.updateVerifiedDeveloper.useMutation()
  function closeModal() {
    if (!mutation.isPending) props.onClose()
  }
  if (!props.verifiedDeveloper) return null
  return (
    <VerifiedDeveloperForm
      key={`${props.isOpen}:${props.verifiedDeveloper.id}`}
      {...props}
      verifiedDeveloper={props.verifiedDeveloper}
      mutation={mutation}
      onClose={closeModal}
    />
  )
}

export default EditVerifiedDeveloperModal
