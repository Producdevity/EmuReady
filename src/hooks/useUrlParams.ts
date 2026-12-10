import { useSearchParams } from 'next/navigation'
import { startTransition, useCallback, useMemo, useOptimistic } from 'react'

type ChangeUrlParams = (
  change: (params: URLSearchParams) => void,
  options?: { push?: boolean },
) => void

export interface UrlParams {
  params: URLSearchParams
  changeParams: ChangeUrlParams
}

/**
 * The query parameters of a page that filters in the browser. A change shows immediately and
 * skips the server, so don't use this where the server renders by `searchParams`.
 */
export function useUrlParams(): UrlParams {
  const [query, setQuery] = useOptimistic(useSearchParams().toString())
  const params = useMemo(() => new URLSearchParams(query), [query])

  const changeParams = useCallback<ChangeUrlParams>(
    (change, options) => {
      // The address already holds earlier changes that are not rendered yet.
      const next = new URLSearchParams(window.location.search)
      change(next)
      const nextQuery = next.toString()
      const url = nextQuery ? `?${nextQuery}` : window.location.pathname

      startTransition(() => {
        setQuery(nextQuery)
        if (options?.push) window.history.pushState(null, '', url)
        else window.history.replaceState(null, '', url)
      })
    },
    [setQuery],
  )

  return { params, changeParams }
}
