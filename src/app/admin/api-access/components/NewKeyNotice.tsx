import { KeyRound } from 'lucide-react'
import { useState } from 'react'
import { type NewKey } from '@/app/admin/api-access/api-key'
import { AdminNotice } from '@/components/admin'
import { Button, Modal } from '@/components/ui'
import { copyToClipboard } from '@/utils/copyToClipboard'

interface Props {
  newKey: NewKey
  onDone: () => void
}

/** Shows a new key in a dialog, and above the list until the person says it is stored. */
export function NewKeyNotice(props: Props) {
  const { newKey } = props
  const [isDialogOpen, setIsDialogOpen] = useState(true)
  const copy = () => copyToClipboard(newKey.plaintext, 'the key')

  return (
    <>
      <AdminNotice
        icon={KeyRound}
        title={`Key for ${newKey.name}`}
        className="mb-4.5"
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={copy}>
              Copy key
            </Button>
            <Button size="sm" variant="secondary" onClick={props.onDone}>
              Done
            </Button>
          </div>
        }
      >
        This key is shown only once. Copy it now.
      </AdminNotice>
      <Modal
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        closeOnBackdropClick={false}
        title="Copy the key now"
        description="The key is shown only once. Store it before you close this."
      >
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-well p-4 shadow-sunken">
          <code className="min-w-0 flex-[1_1_12rem] wrap-anywhere">{newKey.plaintext}</code>
          <Button size="sm" onClick={copy}>
            Copy key
          </Button>
        </div>
        <Button isFullWidth className="mt-5" onClick={props.onDone}>
          I stored the key
        </Button>
      </Modal>
    </>
  )
}
