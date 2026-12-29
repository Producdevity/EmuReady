import { useState } from 'react'

/**
 * The selected rows of a list. Actions apply only to rows on screen, so another `view`, such as a
 * new page, search or filter, starts without a selection.
 */
export function useSelection(view: string) {
  const [selection, setSelection] = useState({ view, ids: [] as string[] })
  const ids = selection.view === view ? selection.ids : []

  return {
    ids,
    set: (next: string[]) => setSelection({ view, ids: next }),
    toggle: (id: string, isSelected: boolean) =>
      setSelection({
        view,
        ids: isSelected ? [...ids, id] : ids.filter((other) => other !== id),
      }),
  }
}
