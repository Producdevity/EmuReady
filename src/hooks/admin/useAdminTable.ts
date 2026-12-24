import { useCallback, useMemo, useState, type ChangeEvent } from 'react'
import { PAGINATION, UI_CONSTANTS } from '@/data/constants'
import { useUrlParams, type UrlParams } from '@/hooks/useUrlParams'
import { useUrlSearch } from '@/hooks/useUrlSearch'
import { AdminTableParamsSchema } from '@/schemas/common'
import { validateClientData } from '@/utils/client-validation'
import { Prisma } from '@orm'
import type { SortDirection } from '@/types/api'

export interface UseAdminTableOptions<TSortField extends string> {
  defaultLimit?: number
  defaultSortField?: TSortField | null
  defaultSortDirection?: SortDirection | null
  enableUrlState?: boolean
}

export interface UseAdminTableReturn<TSortField extends string> {
  search: string
  setSearch: (search: string) => void
  handleSearchChange: (ev: ChangeEvent<HTMLInputElement>) => void
  debouncedSearch: string

  page: number
  setPage: (page: number) => void
  limit: number

  sortField: TSortField | null
  setSortField: (field: TSortField | null) => void
  sortDirection: SortDirection | null
  setSortDirection: (direction: SortDirection | null) => void
  handleSort: (field: string) => void

  additionalParams: Record<string, string>
  setAdditionalParam: (key: string, value: string) => void

  resetFilters: () => void
}

const TABLE_PARAMS = ['search', 'page', 'sortField', 'sortDirection']

function readTableParams(params: URLSearchParams) {
  return validateClientData(
    {
      page: Number(params.get('page') ?? 1),
      sortField: params.get('sortField'),
      sortDirection: params.get('sortDirection'),
    },
    AdminTableParamsSchema.omit({ search: true }),
    { page: 1, sortField: null, sortDirection: null },
  )
}

function useLocalParams(): UrlParams {
  const [query, setQuery] = useState('')
  const params = useMemo(() => new URLSearchParams(query), [query])
  const changeParams = useCallback<UrlParams['changeParams']>((change) => {
    setQuery((current) => {
      const next = new URLSearchParams(current)
      change(next)
      return next.toString()
    })
  }, [])

  return { params, changeParams }
}

export function useAdminTable<TSortField extends string>(
  opts: UseAdminTableOptions<TSortField> = {},
): UseAdminTableReturn<TSortField> {
  const urlParams = useUrlParams()
  const localParams = useLocalParams()
  const tableParams = (opts.enableUrlState ?? true) ? urlParams : localParams
  const { params, changeParams } = tableParams
  const [search, setSearch, debouncedSearch] = useUrlSearch(
    tableParams,
    UI_CONSTANTS.DEBOUNCE_DELAY,
  )

  const { page, sortField, sortDirection } = useMemo(() => {
    const read = readTableParams(params)
    return {
      page: read.page,
      sortField: (read.sortField as TSortField | null) ?? opts.defaultSortField ?? null,
      sortDirection: read.sortDirection ?? opts.defaultSortDirection ?? null,
    }
  }, [params, opts.defaultSortField, opts.defaultSortDirection])

  const additionalParams = useMemo(
    () => Object.fromEntries([...params].filter(([key]) => !TABLE_PARAMS.includes(key))),
    [params],
  )

  const setParam = useCallback(
    (key: string, value: string | null) => {
      changeParams((next) => {
        if (value) next.set(key, value)
        else next.delete(key)
        next.delete('page')
      })
    },
    [changeParams],
  )

  function setPage(newPage: number) {
    changeParams((next) => {
      if (newPage > 1) next.set('page', String(newPage))
      else next.delete('page')
    })
  }

  function handleSort(field: string) {
    const { asc, desc } = Prisma.SortOrder
    const isSorted = field === sortField
    if (isSorted && sortDirection === desc && field !== opts.defaultSortField) {
      setParam('sortField', null)
      setParam('sortDirection', null)
      return
    }
    setParam('sortField', field)
    setParam('sortDirection', isSorted && sortDirection === asc ? desc : asc)
  }

  function resetFilters() {
    setSearch('')
    changeParams((next) => TABLE_PARAMS.forEach((key) => next.delete(key)))
  }

  return {
    search,
    setSearch,
    handleSearchChange: (ev) => setSearch(ev.target.value),
    debouncedSearch,
    page,
    setPage,
    limit: opts.defaultLimit ?? PAGINATION.ADMIN_TABLE_LIMIT,
    sortField,
    setSortField: (field) => setParam('sortField', field),
    sortDirection,
    setSortDirection: (direction) => setParam('sortDirection', direction),
    handleSort,
    additionalParams,
    setAdditionalParam: setParam,
    resetFilters,
  }
}
