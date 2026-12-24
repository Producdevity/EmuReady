import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { UI_CONSTANTS } from '@/data/constants'
import useDebouncedValue from '@/hooks/useDebouncedValue'

export type CatalogOrder = 'name' | 'reports'

interface Options {
  path: string
  /** The parameter that holds the open entry. */
  detailParam: string
}

/** Search, order, filters, page and the open entry of a catalog, kept in the address. */
export function useCatalogUrl(options: Options) {
  const params = useSearchParams()
  const [search, setSearchText] = useState(params.get('search') ?? '')

  function getHref(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params)
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    const query = next.toString()
    return query ? `${options.path}?${query}` : options.path
  }

  function replace(changes: Record<string, string | null>) {
    window.history.replaceState(null, '', getHref(changes))
  }

  const order: CatalogOrder = params.get('order') === 'reports' ? 'reports' : 'name'

  return {
    openId: params.get(options.detailParam),
    getDetailHref: (id: string | null) => getHref({ [options.detailParam]: id }),
    search,
    searchedText: useDebouncedValue(search.trim(), UI_CONSTANTS.DEBOUNCE_DELAY),
    setSearch: (text: string) => {
      setSearchText(text)
      replace({ search: text.trim(), page: null })
    },
    order,
    setOrder: (value: CatalogOrder) =>
      replace({ order: value === 'reports' ? value : null, page: null }),
    page: Math.max(1, Math.trunc(Number(params.get('page'))) || 1),
    setPage: (page: number) => replace({ page: page > 1 ? String(page) : null }),
    getFilter: (name: string) => params.get(name),
    setFilter: (name: string, value: string | null) => replace({ [name]: value, page: null }),
  }
}
