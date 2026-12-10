import { useCallback, useEffect, useRef, useState } from 'react'
import { type UrlParams } from './useUrlParams'

export function useUrlSearch(
  { params, changeParams }: UrlParams,
  debounceMs = 300,
): [string, (value: string) => void, string] {
  const search = params.get('search') ?? ''
  const pendingUpdate = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [draft, setDraft] = useState({ search, value: search })

  if (draft.search !== search) {
    setDraft({ search, value: draft.value.trim() === search ? draft.value : search })
  }

  useEffect(() => {
    return () => {
      if (pendingUpdate.current !== null) clearTimeout(pendingUpdate.current)
      pendingUpdate.current = null
    }
  }, [search])

  const setSearch = useCallback(
    (value: string) => {
      setDraft({ search, value })
      if (pendingUpdate.current !== null) clearTimeout(pendingUpdate.current)

      function updateUrl() {
        pendingUpdate.current = null
        const normalized = value.trim()
        if (normalized === search) return
        changeParams((next) => {
          if (normalized) next.set('search', normalized)
          else next.delete('search')
          next.delete('page')
        })
      }

      if (debounceMs > 0) pendingUpdate.current = setTimeout(updateUrl, debounceMs)
      else updateUrl()
    },
    [changeParams, debounceMs, search],
  )

  return [draft.value, setSearch, search]
}
