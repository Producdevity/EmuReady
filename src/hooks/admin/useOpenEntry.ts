import { useUrlParams } from '@/hooks/useUrlParams'

const PARAM = 'open'
const NEW_ENTRY = 'new'

/** Which entry of a list is open next to it. The address holds it, so Back closes it. */
export function useOpenEntry<TEntry extends { id: string }>(
  entries: readonly TEntry[] | undefined,
) {
  const { params, changeParams } = useUrlParams()
  const param = params.get(PARAM)
  const isNew = param === NEW_ENTRY
  const opened = entries?.find((entry) => entry.id === param)

  function open(id: string) {
    changeParams((next) => next.set(PARAM, id), { push: param === null })
  }

  function close() {
    changeParams((next) => next.delete(PARAM))
  }

  /** Call it with an entry that is about to leave the list. */
  function openNextAfter(id: string) {
    const index = entries?.findIndex((entry) => entry.id === id) ?? -1
    const next = entries?.[index + 1] ?? entries?.[index - 1]
    if (next && param !== null) open(next.id)
    else close()
  }

  return {
    /** The opened entry, or the first one where the list has room for an entry next to it. */
    current: isNew ? undefined : (opened ?? entries?.[0]),
    isNew,
    openId: isNew ? NEW_ENTRY : (opened?.id ?? null),
    open,
    openNew: () => open(NEW_ENTRY),
    openNextAfter,
    close,
  }
}
