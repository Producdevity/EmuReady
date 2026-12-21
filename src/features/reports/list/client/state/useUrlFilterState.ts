import { useCallback, useEffect } from 'react'
import { isNullish } from 'remeda'
import { PAGINATION, type PageSizeOption } from '@/data/constants'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useUrlParams } from '@/hooks/useUrlParams'
import { useUrlSearch } from '@/hooks/useUrlSearch'
import { PageSizePreferenceSchema } from '@/schemas/preferences'
import { type SortDirection } from '@/types/api'
import { Prisma } from '@orm'
import { parseLimit } from './pagination'

const storedPageSizeSchema = PageSizePreferenceSchema.catch(PAGINATION.PUBLIC_DEFAULT_LIMIT)

interface Config<TSortField extends string> {
  storageKey: string
  maxLimit: number
  sortFields: readonly TSortField[]
}

function isOneOf<TValue extends string>(
  values: readonly TValue[],
  value: string | null,
): value is TValue {
  return values.some((candidate) => candidate === value)
}

const SORT_DIRECTIONS: readonly SortDirection[] = [Prisma.SortOrder.asc, Prisma.SortOrder.desc]

export function useUrlFilterState<TSortField extends string>(config: Config<TSortField>) {
  const urlParams = useUrlParams()
  const { params, changeParams } = urlParams
  const [searchInput, setSearch, search] = useUrlSearch(urlParams)

  const urlPage = Math.floor(Number(params.get('page')))
  const urlSortField = params.get('sortField')
  const sortField = isOneOf(config.sortFields, urlSortField) ? urlSortField : null
  const urlSortDirection = params.get('sortDirection')
  const sortDirection = isOneOf(SORT_DIRECTIONS, urlSortDirection) ? urlSortDirection : null
  const myListings = params.get('myListings') === 'true'

  const urlLimit = params.get('limit')
  const [storedLimit, setStoredLimit] = useLocalStorage(
    config.storageKey,
    parseLimit(null, config.maxLimit),
    storedPageSizeSchema,
  )
  const limit = parseLimit(urlLimit || String(storedLimit), config.maxLimit)
  const page =
    Number.isSafeInteger(urlPage) && urlPage > 0 && Number.isSafeInteger((urlPage - 1) * limit)
      ? urlPage
      : 1

  useEffect(() => {
    if (!urlLimit) return
    try {
      setStoredLimit(parseLimit(urlLimit, config.maxLimit), { notifyOnError: false })
    } catch (error) {
      console.warn('Failed to save report page size:', error)
    }
  }, [config.maxLimit, urlLimit, setStoredLimit])

  const updateFilters = useCallback(
    (updates: Record<string, unknown>, push = false) => {
      changeParams(
        (next) => {
          Object.entries(updates).forEach(([key, value]) => {
            const isEmpty = Array.isArray(value)
              ? value.length === 0
              : isNullish(value) || value === ''
            if (isEmpty) next.delete(key)
            else next.set(key, Array.isArray(value) ? JSON.stringify(value) : String(value))
          })

          if (!('page' in updates)) next.delete('page')
        },
        { push },
      )
      if (push) window.scrollTo({ top: 0 })
    },
    [changeParams],
  )

  const setPage = useCallback(
    (value: number) => {
      updateFilters({ page: value }, true)
    },
    [updateFilters],
  )

  const setLimit = useCallback(
    (value: PageSizeOption) => {
      updateFilters({ limit: value, page: 1 }, true)
      setStoredLimit(value)
    },
    [setStoredLimit, updateFilters],
  )

  const setMyListings = useCallback(
    (value: boolean) => {
      updateFilters({ myListings: value ? true : null })
    },
    [updateFilters],
  )

  const handleSort = useCallback(
    (field: string) => {
      if (!isOneOf(config.sortFields, field)) return
      let newSortField: TSortField | null = sortField
      let newSortDirection: SortDirection | null

      if (sortField === field) {
        if (sortDirection === Prisma.SortOrder.asc) {
          newSortDirection = Prisma.SortOrder.desc
        } else if (sortDirection === Prisma.SortOrder.desc) {
          newSortField = null
          newSortDirection = null
        } else {
          newSortDirection = Prisma.SortOrder.asc
        }
      } else {
        newSortField = field
        newSortDirection = Prisma.SortOrder.asc
      }

      updateFilters({
        sortField: newSortField,
        sortDirection: newSortDirection,
      })
    },
    [config.sortFields, sortDirection, sortField, updateFilters],
  )

  const getParam = useCallback((key: string) => params.get(key), [params])

  return {
    getParam,
    updateFilters,
    page,
    limit,
    setPage,
    setLimit,
    search,
    searchInput,
    setSearch,
    sortField,
    sortDirection,
    handleSort,
    myListings,
    setMyListings,
  }
}
