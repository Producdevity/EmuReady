import { useSearchParams, useRouter } from 'next/navigation'
import { useState, useEffect, useCallback, useRef, type ChangeEvent } from 'react'
import { PAGINATION, UI_CONSTANTS } from '@/data/constants'
import { AdminTableParamsSchema } from '@/schemas/common'
import { validateClientData } from '@/utils/client-validation'

export type SortDirection = 'asc' | 'desc' | null

export interface UseAdminTableOptions<TSortField extends string> {
  defaultLimit?: number
  defaultSortField?: TSortField | null
  defaultSortDirection?: SortDirection
  enableUrlState?: boolean
  searchDebounceMs?: number
  additionalParams?: Record<string, string>
}

export interface UseAdminTableReturn<TSortField extends string> {
  // Search state
  search: string
  setSearch: (search: string) => void
  handleSearchChange: (ev: ChangeEvent<HTMLInputElement>) => void
  debouncedSearch: string
  isSearching: boolean

  // Pagination state
  page: number
  setPage: (page: number) => void
  limit: number

  // Sorting state
  sortField: TSortField | null
  setSortField: (field: TSortField | null) => void
  sortDirection: SortDirection
  setSortDirection: (direction: SortDirection) => void
  handleSort: (field: string) => void

  // Additional parameters
  additionalParams: Record<string, string>
  setAdditionalParam: (key: string, value: string) => void

  // URL state management
  updateUrl: () => void
  resetFilters: () => void
}

const STANDARD_TABLE_PARAMS = ['search', 'page', 'sortField', 'sortDirection']

function readUrlState<TSortField extends string>(
  params: URLSearchParams,
  enableUrlState: boolean,
  opts: Pick<
    UseAdminTableOptions<TSortField>,
    'additionalParams' | 'defaultSortField' | 'defaultSortDirection'
  >,
) {
  const fallback = { search: '', page: 1, sortField: null, sortDirection: null }
  const validated = enableUrlState
    ? validateClientData(
        {
          search: params.get('search') ?? '',
          page: parseInt(params.get('page') ?? '1', 10),
          sortField: params.get('sortField'),
          sortDirection: params.get('sortDirection'),
        },
        AdminTableParamsSchema,
        fallback,
      )
    : fallback
  // All non-standard params are captured for reading (e.g., table.additionalParams.brandId),
  // but only keys in managedAdditionalKeysRef are written back by updateUrl.
  const additionalParams: Record<string, string> = { ...(opts.additionalParams ?? {}) }
  if (enableUrlState) {
    params.forEach((value, key) => {
      if (!STANDARD_TABLE_PARAMS.includes(key)) additionalParams[key] = value
    })
  }
  return {
    search: validated.search,
    page: validated.page,
    sortField: (validated.sortField as TSortField | null) ?? opts.defaultSortField ?? null,
    sortDirection: validated.sortDirection ?? opts.defaultSortDirection ?? null,
    additionalParams,
  }
}

function tableQuery(query: string, managedKeys: ReadonlySet<string>) {
  const table = [...new URLSearchParams(query)].filter(
    ([key]) => STANDARD_TABLE_PARAMS.includes(key) || managedKeys.has(key),
  )
  return new URLSearchParams(table.sort(([a], [b]) => a.localeCompare(b))).toString()
}

export function useAdminTable<TSortField extends string>(
  opts: UseAdminTableOptions<TSortField> = {},
): UseAdminTableReturn<TSortField> {
  const searchParams = useSearchParams()
  const router = useRouter()
  const enableUrlState = opts.enableUrlState ?? true
  const searchDebounceMs = opts.searchDebounceMs ?? UI_CONSTANTS.DEBOUNCE_DELAY

  // Tracks additional param keys explicitly managed via setAdditionalParam.
  // Auto-captured params (e.g., modal params like userId) are NOT added here,
  // preventing updateUrl from re-adding params that external code removed.
  const managedAdditionalKeysRef = useRef<Set<string>>(
    new Set(Object.keys(opts.additionalParams ?? {})),
  )

  const [initial] = useState(() => readUrlState(searchParams, enableUrlState, opts))
  const [search, setSearchState] = useState(initial.search)
  const [debouncedSearch, setDebouncedSearch] = useState(initial.search)
  const [page, setPageState] = useState(initial.page)
  const [sortField, setSortFieldState] = useState<TSortField | null>(initial.sortField)
  const [sortDirection, setSortDirectionState] = useState<SortDirection>(initial.sortDirection)
  const [additionalParams, setAdditionalParams] = useState(initial.additionalParams)
  const isSearching = search !== debouncedSearch

  useEffect(() => {
    if (search === debouncedSearch) return
    const timer = setTimeout(() => setDebouncedSearch(search), searchDebounceMs)
    return () => clearTimeout(timer)
  }, [search, debouncedSearch, searchDebounceMs])

  // Back/forward and links to the same page change the URL without remounting the table, so any
  // query this hook did not write itself is read back into its state.
  const query = searchParams.toString()
  const lastQueryRef = useRef(query)
  // Oldest first. Next can drop a replace that a newer one supersedes, so a reflected write also
  // retires every older one instead of leaving it to swallow a later external navigation.
  const pendingWritesRef = useRef<string[]>([])
  useEffect(() => {
    if (!enableUrlState || query === lastQueryRef.current) return
    const previousQuery = lastQueryRef.current
    lastQueryRef.current = query
    const reflected = pendingWritesRef.current.indexOf(query)
    if (reflected !== -1) {
      pendingWritesRef.current.splice(0, reflected + 1)
      return
    }
    pendingWritesRef.current = []
    const urlOpts = {
      additionalParams: opts.additionalParams,
      defaultSortField: opts.defaultSortField,
      defaultSortDirection: opts.defaultSortDirection,
    }
    const state = readUrlState(new URLSearchParams(query), enableUrlState, urlOpts)
    setAdditionalParams(state.additionalParams)
    // Modal links copy the table params from a URL that may predate a pending write, so a change
    // limited to other params must keep the local search draft and page.
    const managedKeys = managedAdditionalKeysRef.current
    if (tableQuery(query, managedKeys) === tableQuery(previousQuery, managedKeys)) return
    setSearchState(state.search)
    setDebouncedSearch(state.search)
    setPageState(state.page)
    setSortFieldState(state.sortField)
    setSortDirectionState(state.sortDirection)
  }, [
    enableUrlState,
    query,
    opts.additionalParams,
    opts.defaultSortField,
    opts.defaultSortDirection,
  ])

  // Update URL when state changes.
  // Reads from current URL to preserve params managed by external code (e.g., modal userId).
  // Only modifies standard table params and explicitly-managed additional params.
  const updateUrl = useCallback(() => {
    if (!enableUrlState) return

    const params = new URLSearchParams(window.location.search)
    const currentQuery = params.toString()

    // Standard table params — always managed by this hook
    const setOrDelete = (key: string, value: string | null | undefined) => {
      if (value) params.set(key, value)
      else params.delete(key)
    }

    setOrDelete('search', debouncedSearch?.trim() || null)
    setOrDelete('page', page && page > 1 ? page.toString() : null)
    setOrDelete('sortField', sortField)
    setOrDelete('sortDirection', sortDirection)

    // Only write additional params that were explicitly managed via setAdditionalParam
    for (const key of managedAdditionalKeysRef.current) {
      setOrDelete(key, additionalParams[key] || null)
    }

    const nextQuery = params.toString()
    // Until a pending replace commits, the address bar still shows the query it replaces.
    if (nextQuery === (pendingWritesRef.current.at(-1) ?? currentQuery)) return
    // A replace back to the shown query leaves the search params unchanged, so it is never reflected.
    if (nextQuery === currentQuery) pendingWritesRef.current = []
    else pendingWritesRef.current.push(nextQuery)
    const url = nextQuery ? `${window.location.pathname}?${nextQuery}` : window.location.pathname
    router.replace(url, { scroll: false })
  }, [enableUrlState, debouncedSearch, page, sortField, sortDirection, additionalParams, router])

  // Update URL when relevant state changes
  useEffect(() => {
    if (enableUrlState) updateUrl()
  }, [debouncedSearch, page, sortField, sortDirection, additionalParams, enableUrlState, updateUrl])

  const setSearch = (newSearch: string) => {
    setSearchState(newSearch)
    setPageState(1) // Reset to first page when searching
  }

  const setPage = (newPage: number) => setPageState(newPage)

  const setSortField = (field: TSortField | null) => {
    setSortFieldState(field)
    setPageState(1) // Reset to first page when sorting
  }

  const setSortDirection = (direction: SortDirection) => {
    setSortDirectionState(direction)
    setPageState(1) // Reset to first page when sorting
  }

  const setAdditionalParam = (key: string, value: string) => {
    managedAdditionalKeysRef.current.add(key)
    setAdditionalParams((prev) => {
      const newParams = { ...prev }

      if (value === '') {
        delete newParams[key]
      } else {
        newParams[key] = value
      }

      return newParams
    })
    setPageState(1) // Reset to first page when changing filters
  }

  const handleSearchChange = (ev: ChangeEvent<HTMLInputElement>) => {
    setSearch(ev.target.value)
  }

  const handleSort = (field: string) => {
    let newSortField: TSortField | null = sortField
    let newSortDirection: SortDirection

    if (sortField === field) {
      if (sortDirection === 'asc') {
        newSortDirection = 'desc'
      } else if (sortDirection === 'desc') {
        newSortField = null
        newSortDirection = null
      } else {
        newSortDirection = 'asc'
      }
    } else {
      newSortField = field as TSortField
      newSortDirection = 'asc'
    }

    setSortField(newSortField)
    setSortDirection(newSortDirection)
  }

  const resetFilters = () => {
    setSearch('')
    setPageState(1)
    setSortField(opts.defaultSortField ?? null)
    setSortDirection(opts.defaultSortDirection ?? null)
    setAdditionalParams({})
  }

  return {
    search: search ?? '',
    setSearch,
    handleSearchChange,
    debouncedSearch: debouncedSearch ?? '',
    isSearching,
    page: page ?? 1,
    setPage,
    limit: opts.defaultLimit ?? PAGINATION.ADMIN_TABLE_LIMIT,
    sortField,
    setSortField,
    sortDirection,
    setSortDirection,
    handleSort,
    additionalParams,
    setAdditionalParam,
    updateUrl,
    resetFilters,
  }
}
