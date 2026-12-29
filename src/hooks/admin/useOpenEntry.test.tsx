import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useOpenEntry } from './useOpenEntry'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

const entries = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

function show(query = '', list: typeof entries | undefined = entries) {
  window.history.replaceState(null, '', `/admin/devices${query}`)
  return renderHook(() => useOpenEntry(list))
}

beforeEach(() => vi.restoreAllMocks())

describe('useOpenEntry', () => {
  it('shows the first entry until one is opened', () => {
    const { result } = show('?page=2')
    expect(result.current).toMatchObject({ current: { id: 'a' }, openId: null })

    act(() => result.current.open('b'))
    expect(window.location.search).toBe('?page=2&open=b')
  })

  it('adds one step to the history, however many entries are opened', () => {
    const push = vi.spyOn(window.history, 'pushState')
    const first = show()
    act(() => first.result.current.open('a'))
    expect(push).toHaveBeenCalledTimes(1)

    const second = show('?open=a')
    act(() => second.result.current.open('b'))
    expect(push).toHaveBeenCalledTimes(1)
  })

  it('opens the form for a new entry', () => {
    const { result } = show('?open=new')
    expect(result.current).toMatchObject({ current: undefined, isNew: true, openId: 'new' })
  })

  it('goes back to the first entry when the address names an unknown one', () => {
    const { result } = show('?open=gone')
    expect(result.current).toMatchObject({ current: { id: 'a' }, openId: null })
  })

  it('opens the neighbour of an entry that leaves the list', () => {
    const { result } = show('?open=b')
    act(() => result.current.openNextAfter('b'))
    expect(window.location.search).toBe('?open=c')

    const last = show('?open=c')
    act(() => last.result.current.openNextAfter('c'))
    expect(window.location.search).toBe('?open=b')

    const only = show('?open=a', [{ id: 'a' }])
    act(() => only.result.current.openNextAfter('a'))
    expect(window.location.search).toBe('')
  })
})
