import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UrlProvider } from '@/test/navigation'
import { useAdminTable, type UseAdminTableOptions } from './useAdminTable'

vi.mock('next/navigation', () => import('@/test/navigation'))

const SORT_FIELDS = ['name', 'createdAt'] as const
type SortField = (typeof SORT_FIELDS)[number]

const NEWEST_FIRST: Partial<UseAdminTableOptions<SortField>> = {
  defaultSortField: 'createdAt',
  defaultSortDirection: 'desc',
}

function openTable(query = '', options: Partial<UseAdminTableOptions<SortField>> = {}) {
  window.history.replaceState(null, '', `/admin/reports${query}`)
  return renderHook(() => useAdminTable({ sortFields: SORT_FIELDS, ...options }), {
    wrapper: UrlProvider,
  })
}

function openLink(query: string) {
  act(() => window.history.pushState(null, '', `/admin/reports${query}`))
}

function finishTyping() {
  act(() => {
    vi.advanceTimersByTime(300)
  })
}

describe('useAdminTable', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('starts on the first page without a search or sort', () => {
    const { result } = openTable()

    expect(result.current).toMatchObject({
      search: '',
      debouncedSearch: '',
      page: 1,
      limit: 20,
      sortField: null,
      sortDirection: null,
      additionalParams: {},
    })
  })

  it('uses the defaults of the page and keeps them out of the address', () => {
    const { result } = openTable('', { ...NEWEST_FIRST, defaultLimit: 50 })

    expect(result.current).toMatchObject({
      limit: 50,
      sortField: 'createdAt',
      sortDirection: 'desc',
    })
    expect(window.location.search).toBe('')
  })

  it('reads the table from the address', () => {
    const { result } = openTable(
      '?search=zelda&page=3&sortField=name&sortDirection=asc&type=pc',
      NEWEST_FIRST,
    )

    expect(result.current).toMatchObject({
      search: 'zelda',
      debouncedSearch: 'zelda',
      page: 3,
      sortField: 'name',
      sortDirection: 'asc',
      additionalParams: { type: 'pc' },
    })
  })

  it.each(['?page=0', '?page=abc', '?sortDirection=up'])('ignores %s', (query) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { result } = openTable(query)

    expect(result.current).toMatchObject({ page: 1, sortDirection: null })
  })

  it.each(['password', 'toString', ''])('uses the default for the unknown sort %j', (sortField) => {
    const { result } = openTable(`?sortField=${sortField}`, NEWEST_FIRST)

    expect(result.current).toMatchObject({ sortField: 'createdAt', sortDirection: 'desc' })
  })

  it('follows a link or the back button', () => {
    const { result } = openTable('?type=handheld')
    openLink('?type=pc&search=zelda&page=3&sortField=createdAt&sortDirection=desc')

    expect(result.current).toMatchObject({
      search: 'zelda',
      debouncedSearch: 'zelda',
      page: 3,
      sortField: 'createdAt',
      sortDirection: 'desc',
      additionalParams: { type: 'pc' },
    })
  })

  it('applies the search after a pause and returns to the first page', () => {
    const { result } = openTable('?page=3&type=pc')
    act(() => result.current.setSearch('zelda'))
    expect(result.current).toMatchObject({ search: 'zelda', debouncedSearch: '', page: 3 })

    finishTyping()
    expect(result.current).toMatchObject({ search: 'zelda', debouncedSearch: 'zelda', page: 1 })
    expect(window.location.search).toBe('?type=pc&search=zelda')
  })

  it('keeps unfinished typing when a dialog adds its own parameter', () => {
    const { result } = openTable()
    act(() => result.current.setSearch('zel'))
    openLink('?userId=user-1')
    expect(result.current.search).toBe('zel')

    finishTyping()
    expect(result.current.debouncedSearch).toBe('zel')
    expect(window.location.search).toBe('?userId=user-1&search=zel')
  })

  it('does not bring back a parameter that a closed dialog removed', () => {
    const { result } = openTable('?userId=user-1&page=2')
    openLink('?page=2')
    act(() => result.current.setPage(3))

    expect(result.current.additionalParams).toEqual({})
    expect(window.location.search).toBe('?page=3')
  })

  it('leaves the first page out of the address', () => {
    const { result } = openTable()
    act(() => result.current.setPage(2))
    expect(window.location.search).toBe('?page=2')

    act(() => result.current.setPage(1))
    expect(window.location.search).toBe('')
    expect(result.current.page).toBe(1)
  })

  it('sorts a column up, down and then not at all', () => {
    const { result } = openTable('?page=3')
    act(() => result.current.handleSort('name'))
    expect(result.current).toMatchObject({ sortField: 'name', sortDirection: 'asc', page: 1 })

    act(() => result.current.handleSort('name'))
    expect(result.current).toMatchObject({ sortField: 'name', sortDirection: 'desc' })

    act(() => result.current.handleSort('name'))
    expect(result.current).toMatchObject({ sortField: null, sortDirection: null })
    expect(window.location.search).toBe('')
  })

  it('starts up again on another column', () => {
    const { result } = openTable('?sortField=name&sortDirection=desc')
    act(() => result.current.handleSort('createdAt'))

    expect(result.current).toMatchObject({ sortField: 'createdAt', sortDirection: 'asc' })
  })

  it('returns to the default sort, whose own column only turns around', () => {
    const { result } = openTable('?sortField=name&sortDirection=desc', NEWEST_FIRST)
    act(() => result.current.handleSort('name'))
    expect(result.current).toMatchObject({ sortField: 'createdAt', sortDirection: 'desc' })

    act(() => result.current.handleSort('createdAt'))
    expect(result.current).toMatchObject({ sortField: 'createdAt', sortDirection: 'asc' })
    act(() => result.current.handleSort('createdAt'))
    expect(result.current).toMatchObject({ sortField: 'createdAt', sortDirection: 'desc' })
  })

  it('applies several changes made together', () => {
    const { result } = openTable('?page=4')
    act(() => {
      result.current.setAdditionalParam('status', 'DELETED')
      result.current.setSortField('createdAt')
      result.current.setSortDirection('desc')
    })

    expect(result.current).toMatchObject({
      page: 1,
      sortField: 'createdAt',
      sortDirection: 'desc',
      additionalParams: { status: 'DELETED' },
    })
  })

  it('removes an emptied filter from the address', () => {
    const { result } = openTable('?brandId=brand-1&page=2')
    act(() => result.current.setAdditionalParam('brandId', ''))

    expect(result.current).toMatchObject({ page: 1, additionalParams: {} })
    expect(window.location.search).toBe('')
  })

  it('resets the search, page and sort, also while typing', () => {
    const { result } = openTable(
      '?search=zelda&page=2&sortField=name&sortDirection=asc',
      NEWEST_FIRST,
    )
    act(() => result.current.setSearch('mario'))
    act(() => result.current.resetFilters())
    finishTyping()

    expect(result.current).toMatchObject({
      search: '',
      debouncedSearch: '',
      page: 1,
      sortField: 'createdAt',
      sortDirection: 'desc',
    })
    expect(window.location.search).toBe('')
  })

  it('leaves the address alone when the page keeps the table to itself', () => {
    const { result } = openTable('?page=5&search=zelda', { enableUrlState: false })
    expect(result.current).toMatchObject({ page: 1, search: '' })

    act(() => result.current.setPage(2))
    act(() => result.current.handleSort('name'))
    act(() => result.current.setSearch('mario'))
    finishTyping()

    expect(result.current).toMatchObject({ page: 1, sortField: 'name', debouncedSearch: 'mario' })
    expect(window.location.search).toBe('?page=5&search=zelda')
  })
})
