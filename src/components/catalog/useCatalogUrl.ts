import { type SelectChoice } from '@/components/ui'
import { useUrlParams } from '@/hooks/useUrlParams'
import { useUrlSearch } from '@/hooks/useUrlSearch'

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
  const urlParams = useUrlParams()
  const { params, changeParams } = urlParams
  const [search, setSearch, searchedText] = useUrlSearch(urlParams)

  function getDetailHref(id: string | null) {
    const next = new URLSearchParams(params)
    setParam(next, options.detailParam, id)
    const query = next.toString()
    return query ? `${options.path}?${query}` : options.path
  }

  function setFilter(name: string, value: string | null) {
    changeParams((next) => {
      setParam(next, name, value)
      next.delete('page')
    })
  }

  const [defaultOrder] = options.orders
  const order = (options.orders.find(({ value }) => value === params.get('order')) ?? defaultOrder)
    .value

  return {
    openId: params.get(options.detailParam),
    getDetailHref,
    search,
    searchedText,
    setSearch,
    orders: options.orders,
    order,
    setOrder: (value: TOrder) => setFilter('order', value === defaultOrder.value ? null : value),
    page: Math.max(1, Math.trunc(Number(params.get('page'))) || 1),
    setPage: (page: number) =>
      changeParams((next) => setParam(next, 'page', page > 1 ? String(page) : null)),
    getFilter: (name: string) => params.get(name),
    setFilter,
  }
}

function setParam(params: URLSearchParams, name: string, value: string | null) {
  if (value) params.set(name, value)
  else params.delete(name)
}
