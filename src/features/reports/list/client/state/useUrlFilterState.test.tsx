import { act, renderHook } from '@testing-library/react'
import { type PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UrlProvider } from '@/test/navigation'
import { parseArrayParam } from '@/utils/parse-params'
import { useUrlFilterState } from './useUrlFilterState'

vi.mock('next/navigation', () => import('@/test/navigation'))

const config = { storageKey: 'test-filters', maxLimit: 100, sortFields: ['createdAt'] }

function openPage(search: string, slowPage?: Promise<void>) {
  window.history.replaceState(null, '', `/listings${search}`)
  return renderHook(() => useUrlFilterState(config), {
    wrapper: (props: PropsWithChildren) => (
      <UrlProvider slowPage={slowPage}>{props.children}</UrlProvider>
    ),
  })
}

describe('report filters in the address', () => {
  const scrollTo = vi.fn()

  beforeEach(() => {
    scrollTo.mockClear()
    vi.stubGlobal('localStorage', { getItem: vi.fn(() => null), setItem: vi.fn() })
    vi.stubGlobal('scrollTo', scrollTo)
  })

  afterEach(() => vi.unstubAllGlobals())

  it('shows every choice at once and keeps it while the page is still updating', async () => {
    const slowPage = Promise.withResolvers<void>()
    const { result } = openPage('', slowPage.promise)
    const devices = () => parseArrayParam(result.current.getParam('deviceIds'))

    await act(async () => result.current.updateFilters({ deviceIds: ['a'] }))
    expect(devices()).toEqual(['a'])

    await act(async () => result.current.updateFilters({ deviceIds: [...devices(), 'b'] }))
    await act(async () => result.current.updateFilters({ systemIds: ['switch'] }))
    expect(devices()).toEqual(['a', 'b'])
    expect(result.current.getParam('systemIds')).toBe('["switch"]')

    await act(async () => slowPage.resolve())
    expect(devices()).toEqual(['a', 'b'])
    expect(result.current.getParam('systemIds')).toBe('["switch"]')
  })

  it('combines two changes made before the page rendered again', () => {
    const { result } = openPage('?page=3')

    act(() => {
      result.current.updateFilters({ deviceIds: ['a'] })
      result.current.updateFilters({ systemIds: ['switch'] })
    })

    expect(Object.fromEntries(new URLSearchParams(window.location.search))).toEqual({
      deviceIds: '["a"]',
      systemIds: '["switch"]',
    })
  })

  it('removes emptied filters and keeps the address clean', () => {
    const { result } = openPage('?deviceIds=%5B%22a%22%5D&minMemory=8&page=2')

    act(() => result.current.updateFilters({ deviceIds: [], minMemory: null }))

    expect(window.location.href).toBe(`${window.location.origin}/listings`)
  })

  it('stays in place for a filter and goes back to the top for a new page', () => {
    const { result } = openPage('')
    const entries = window.history.length

    act(() => result.current.updateFilters({ deviceIds: ['a'] }))
    expect(scrollTo).not.toHaveBeenCalled()
    expect(window.history.length).toBe(entries)

    act(() => result.current.setPage(4))
    expect(result.current.page).toBe(4)
    expect(scrollTo).toHaveBeenCalledOnce()
    expect(window.history.length).toBe(entries + 1)
  })

  it('reads only known sort choices from the address', () => {
    const { result } = openPage('?sortField=password&sortDirection=sideways')

    expect(result.current.sortField).toBeNull()
    expect(result.current.sortDirection).toBeNull()

    act(() => result.current.handleSort('password'))
    expect(window.location.search).toBe('?sortField=password&sortDirection=sideways')
  })

  it('sorts ascending, then descending, then not at all', () => {
    const { result } = openPage('')

    act(() => result.current.handleSort('createdAt'))
    expect([result.current.sortField, result.current.sortDirection]).toEqual(['createdAt', 'asc'])

    act(() => result.current.handleSort('createdAt'))
    expect([result.current.sortField, result.current.sortDirection]).toEqual(['createdAt', 'desc'])

    act(() => result.current.handleSort('createdAt'))
    expect([result.current.sortField, result.current.sortDirection]).toEqual([null, null])
    expect(window.location.search).toBe('')
  })
})
