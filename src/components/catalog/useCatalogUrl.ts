import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { type SelectChoice } from '@/components/ui'
import { UI_CONSTANTS } from '@/data/constants'
import useDebouncedValue from '@/hooks/useDebouncedValue'

interface Options<TOrder extends string> {
  path: string
  /** The parameter that holds the open entry. */
  detailParam: string
  /** The first one is the default and stays out of the address. */
  orders: readonly [SelectChoice<TOrder>, ...SelectChoice<TOrder>[]]
}

export interface CatalogControl<TOrder extends string> {
  search: string
  setSearch: (text: string) => void
  orders: readonly SelectChoice<TOrder>[]
  order: TOrder
  setOrder: (order: TOrder) => void
}

/** Search, order, filters, page and the open entry of a catalog, kept in the address. */
export function useCatalogUrl<TOrder extends string>(options: Options<TOrder>) {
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

  const [defaultOrder] = options.orders
  const order = (options.orders.find(({ value }) => value === params.get('order')) ?? defaultOrder)
    .value

  return {
    openId: params.get(options.detailParam),
    getDetailHref: (id: string | null) => getHref({ [options.detailParam]: id }),
    search,
    searchedText: useDebouncedValue(search.trim(), UI_CONSTANTS.DEBOUNCE_DELAY),
    setSearch: (text: string) => {
      setSearchText(text)
      replace({ search: text.trim(), page: null })
    },
    orders: options.orders,
    order,
    setOrder: (value: TOrder) =>
      replace({ order: value === defaultOrder.value ? null : value, page: null }),
    page: Math.max(1, Math.trunc(Number(params.get('page'))) || 1),
    setPage: (page: number) => replace({ page: page > 1 ? String(page) : null }),
    getFilter: (name: string) => params.get(name),
    setFilter: (name: string, value: string | null) => replace({ [name]: value, page: null }),
  }
}
