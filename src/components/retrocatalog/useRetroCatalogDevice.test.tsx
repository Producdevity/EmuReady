import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import http from '@/rest/http'
import { useRetroCatalogDevice } from './useRetroCatalogDevice'
import type { PropsWithChildren } from 'react'

vi.mock('@/rest/http', () => ({ default: { get: vi.fn() } }))

const device = {
  id: 'retroid-pocket-5',
  brandName: 'Retroid',
  modelName: 'Pocket 5',
  url: 'https://retrocatalog.com/retro-handhelds/retroid-pocket-5',
}

function createLookup() {
  const queryClient = new QueryClient()

  function Wrapper(props: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{props.children}</QueryClientProvider>
  }

  return () =>
    renderHook(() => useRetroCatalogDevice({ brandName: 'Retroid', modelName: 'Pocket 5' }), {
      wrapper: Wrapper,
    })
}

describe('useRetroCatalogDevice', () => {
  afterEach(() => {
    vi.mocked(http.get).mockReset()
  })

  it('looks the device up again after a lookup that got no answer', async () => {
    vi.mocked(http.get)
      .mockResolvedValueOnce({ data: null })
      .mockResolvedValueOnce({ data: [device] })
    const lookup = createLookup()

    const first = lookup()
    await waitFor(() => expect(first.result.current.isLoading).toBe(false))
    expect(first.result.current.exists).toBe(false)
    first.unmount()

    const second = lookup()
    await waitFor(() => expect(second.result.current.exists).toBe(true))
    expect(second.result.current.url).toBe(`${device.url}?referrer=emuready`)
  })

  it.each([
    ['a match', [device], true],
    ['no match', [], false],
  ])('remembers %s', async (_name, data, exists) => {
    vi.mocked(http.get).mockResolvedValue({ data })
    const lookup = createLookup()

    const first = lookup()
    await waitFor(() => expect(first.result.current.isLoading).toBe(false))
    first.unmount()

    const second = lookup()
    expect(second.result.current.isLoading).toBe(false)
    expect(second.result.current.exists).toBe(exists)
    expect(http.get).toHaveBeenCalledTimes(1)
  })
})
