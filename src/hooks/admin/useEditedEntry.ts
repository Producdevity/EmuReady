import { useState } from 'react'
import { useConfirmDialog } from '@/components/ui'
import { useOpenEntry } from './useOpenEntry'

interface EditedEntry<TEntry> {
  /** Undefined for a new entry. */
  entry: TEntry | undefined
}

/**
 * The open entry of a list whose entries are edited next to it. An entry with unsaved changes stays
 * open while the list around it changes, and opening another one asks first.
 */
export function useEditedEntry<TEntry extends { id: string }>(
  entries: readonly TEntry[] | undefined,
) {
  const openEntry = useOpenEntry(entries)
  const confirm = useConfirmDialog()
  const [edited, setEdited] = useState<EditedEntry<TEntry> | null>(null)
  const editedId = edited?.entry?.id
  const current = edited
    ? (entries?.find((entry) => entry.id === editedId) ?? edited.entry)
    : openEntry.current
  const isNew = edited ? !edited.entry : openEntry.isNew

  /** Resolves to false when the person keeps editing. */
  async function leave() {
    if (!edited) return true
    const isDiscarded = await confirm({
      title: 'Discard your changes?',
      description: 'They are not saved.',
      confirmText: 'Discard changes',
      cancelText: 'Keep editing',
      confirmVariant: 'danger',
    })
    if (isDiscarded) setEdited(null)
    return isDiscarded
  }

  async function open(id: string) {
    if (id === current?.id || (await leave())) openEntry.open(id)
  }

  /** Resolves to false when the person keeps editing another entry. */
  async function openNew() {
    if (!isNew && !(await leave())) return false
    openEntry.openNew()
    return true
  }

  /** Call it after an entry was saved or deleted. */
  function forgetChanges() {
    setEdited(null)
  }

  return {
    current,
    isNew,
    openId: openEntry.openId,
    open: (id: string) => void open(id),
    openNew,
    close: openEntry.close,
    leave,
    setHasChanges: (hasChanges: boolean) => setEdited(hasChanges ? { entry: current } : null),
    forgetChanges,
    openSaved: (id: string) => {
      forgetChanges()
      openEntry.open(id)
    },
    openNextAfter: (id: string) => {
      forgetChanges()
      openEntry.openNextAfter(id)
    },
    cancel: () => {
      forgetChanges()
      openEntry.close()
    },
  }
}
