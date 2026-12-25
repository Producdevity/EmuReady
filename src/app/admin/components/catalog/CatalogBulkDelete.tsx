import { useState } from 'react'
import { BulkBar, CannotDeleteDialog } from '@/components/admin'
import { Button, useConfirmDialog } from '@/components/ui'
import { runWithToast } from '@/utils/runWithToast'
import { formatCountLabel } from '@/utils/text'

interface Props<TEntry extends { id: string }> {
  /** The kind of entry in the middle of a sentence, for example "badge". */
  noun: string
  /** The entries on this page. */
  entries: readonly TEntry[]
  selectedIds: readonly string[]
  onSelect: (ids: string[]) => void
  getName: (entry: TEntry) => string
  isInUse: (entry: TEntry) => boolean
  remove: (entry: TEntry) => Promise<unknown>
  /** What the question before deleting says. */
  deleteNote?: string
  /** Runs after the deletion, also when a part of it failed. */
  onDone: () => Promise<unknown>
}

/** Deletes the selected entries. The ones in use stay. */
export function CatalogBulkDelete<TEntry extends { id: string }>(props: Props<TEntry>) {
  const { noun, getName, deleteNote = 'You cannot undo this.' } = props
  const confirm = useConfirmDialog()
  const [isDeleting, setIsDeleting] = useState(false)
  const [hasNothingToDelete, setHasNothingToDelete] = useState(false)
  const selected = props.entries.filter((entry) => props.selectedIds.includes(entry.id))
  const unused = selected.filter((entry) => !props.isInUse(entry))
  const used = selected.filter(props.isInUse)

  async function removeSelected() {
    if (unused.length === 0) {
      setHasNothingToDelete(true)
      return
    }
    const count = formatCountLabel(noun, unused.length)
    const confirmed = await confirm({
      title: `Delete ${count}?`,
      description:
        used.length > 0
          ? `In use, so not deleted: ${used.map(getName).join(', ')}. ${deleteNote}`
          : deleteNote,
      confirmText: `Delete ${count}`,
      cancelText: 'Cancel',
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    setIsDeleting(true)
    const succeeded = await runWithToast(async () => {
      for (const entry of unused) await props.remove(entry)
      return `${count} deleted`
    }, `Failed to delete every selected ${noun}`)
    if (succeeded) props.onSelect([])
    await props.onDone()
    setIsDeleting(false)
  }

  return (
    <>
      <BulkBar
        selectedIds={props.selectedIds}
        pageIds={props.entries.map((entry) => entry.id)}
        onChange={props.onSelect}
      >
        <Button
          variant="danger"
          size="sm"
          isLoading={isDeleting}
          onClick={() => void removeSelected()}
        >
          Delete
        </Button>
      </BulkBar>
      {hasNothingToDelete && (
        <CannotDeleteDialog
          name={selected.length === 1 ? used.map(getName).join() : `These ${noun}s`}
          onClose={() => setHasNothingToDelete(false)}
        >
          {selected.length === 1 ? 'It is in use.' : 'All of them are in use.'}
        </CannotDeleteDialog>
      )}
    </>
  )
}
