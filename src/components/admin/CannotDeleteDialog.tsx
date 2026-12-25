import { type ReactNode } from 'react'
import { Button, Modal } from '@/components/ui'

interface Props {
  /** What the person tried to delete. */
  name: string
  /** Why it cannot be deleted. */
  children: ReactNode
  onClose: () => void
}

export function CannotDeleteDialog(props: Props) {
  return (
    <Modal isOpen onClose={props.onClose} title={`${props.name} cannot be deleted`} size="md">
      <p className="text-soft">{props.children}</p>
      <div className="mt-6 flex justify-end">
        <Button variant="secondary" onClick={props.onClose}>
          Close
        </Button>
      </div>
    </Modal>
  )
}
