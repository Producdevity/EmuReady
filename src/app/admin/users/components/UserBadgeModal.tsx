'use client'

import { useEffect, useRef } from 'react'
import { Dialog, DialogContent } from '@/components/ui'
import { api } from '@/lib/api'
import { type RouterOutput } from '@/types/trpc'
import { UserBadgeForm } from './UserBadgeForm'

export type User = Pick<RouterOutput['users']['get']['users'][number], 'id' | 'name' | 'email'>

export interface Props {
  isOpen: boolean
  onClose: () => void
  user: User | null
  onSuccess: () => void
}

export default function UserBadgeModal(props: Props) {
  const modalActive = useRef(false)
  useEffect(() => {
    modalActive.current = true
    return () => {
      modalActive.current = false
    }
  }, [])
  const assignBadgeMutation = api.badges.assignToUser.useMutation()
  const removeBadgeMutation = api.badges.removeFromUser.useMutation()
  const isPending = assignBadgeMutation.isPending || removeBadgeMutation.isPending

  function closeModal() {
    if (!isPending) props.onClose()
  }

  return (
    <Dialog
      open={props.isOpen && Boolean(props.user)}
      onOpenChange={(open) => !open && closeModal()}
    >
      <DialogContent
        className="max-w-2xl max-h-[80vh] overflow-hidden"
        showCloseButton={!isPending}
      >
        {props.user && (
          <UserBadgeForm
            key={`${props.isOpen}:${props.user.id}`}
            user={props.user}
            modalActive={modalActive}
            onClose={closeModal}
            onSuccess={props.onSuccess}
            assignBadgeMutation={assignBadgeMutation}
            removeBadgeMutation={removeBadgeMutation}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
