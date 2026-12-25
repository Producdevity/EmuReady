import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useUserPageState } from './useUserPageState'

const mocks = vi.hoisted(() => ({ query: '', change: vi.fn() }))

vi.mock('@/hooks/useUrlParams', () => ({
  useUrlParams: () => ({
    params: new URLSearchParams(mocks.query),
    changeParams: (change: (params: URLSearchParams) => void) => {
      const next = new URLSearchParams(mocks.query)
      change(next)
      mocks.change(next.toString())
    },
  }),
}))

beforeEach(() => {
  mocks.query = ''
  mocks.change.mockReset()
})

it('reads the tab, pages and filters of an old link', () => {
  mocks.query = 'tab=votes&votesPage=4&search=mario&device=device-1&emulator=Eden&rating=2'
  const { result } = renderHook(useUserPageState)

  expect(result.current.tab).toBe('votes')
  expect(result.current.getPage('votes')).toBe(4)
  expect(result.current.getPage('listings')).toBe(1)
  expect(result.current.search).toBe('mario')
  expect(result.current.filters).toEqual({
    rating: 2,
    system: undefined,
    emulator: 'Eden',
    device: 'device-1',
  })
})

it('ignores values that make no sense', () => {
  mocks.query = 'tab=admin&listingsPage=-3&rating=best&system=switch'
  const { result } = renderHook(useUserPageState)

  expect(result.current.tab).toBe('listings')
  expect(result.current.getPage('listings')).toBe(1)
  expect(result.current.filters.rating).toBeUndefined()
  expect(result.current.filters.system).toBeUndefined()
})

it('starts at page one after a change of tab or filter', () => {
  mocks.query = 'listingsPage=3&search=mario'
  const { result } = renderHook(useUserPageState)

  act(() => result.current.setTab('pcListings'))
  expect(mocks.change).toHaveBeenLastCalledWith('search=mario&tab=pcListings')
  act(() => result.current.setFilter('emulator', 'Eden'))
  expect(mocks.change).toHaveBeenLastCalledWith('search=mario&emulator=Eden')
  act(() => result.current.clearResults())
  expect(mocks.change).toHaveBeenLastCalledWith('')
})

it('starts at page one after a search', () => {
  vi.useFakeTimers()
  mocks.query = 'tab=pcListings&pcListingsPage=2'
  const { result } = renderHook(useUserPageState)

  act(() => result.current.setSearchText('zelda'))
  act(() => {
    vi.runAllTimers()
  })
  expect(mocks.change).toHaveBeenLastCalledWith('tab=pcListings&search=zelda')
  vi.useRealTimers()
})
