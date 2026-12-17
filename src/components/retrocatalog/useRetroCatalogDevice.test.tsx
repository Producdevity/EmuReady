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

function createWrapper() {
  const queryClient = new QueryClient()

  return function Wrapper(props: PropsWithChildren) {
    return <QueryClientProvider client={queryClient}>{props.children}</QueryClientProvider>
  }
}

function createLookup() {
  const wrapper = createWrapper()

  return () =>
    renderHook(() => useRetroCatalogDevice({ brandName: 'Retroid', modelName: 'Pocket 5' }), {
      wrapper,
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

  it('asks for the device by its encoded brand and model', async () => {
    vi.mocked(http.get).mockResolvedValue({ data: [device] })

    const lookup = renderHook(
      () => useRetroCatalogDevice({ brandName: 'AYN & Co', modelName: 'Odin 2/Pro' }),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(lookup.result.current.exists).toBe(true))
    expect(http.get).toHaveBeenCalledExactlyOnceWith(
      '/api/retrocatalog/AYN%20%26%20Co/Odin%202%2FPro',
    )
    expect(lookup.result.current.deviceId).toBe(device.id)
  })

  it.each([
    ['is disabled', { brandName: 'Retroid', modelName: 'Pocket 5', enabled: false }],
    ['has no brand', { brandName: '', modelName: 'Pocket 5' }],
    ['has no model', { brandName: 'Retroid', modelName: '' }],
  ])('does not look up a device that %s', async (_name, options) => {
    const lookup = renderHook(() => useRetroCatalogDevice(options), { wrapper: createWrapper() })

    expect(lookup.result.current).toEqual({
      exists: false,
      url: null,
      isLoading: false,
      deviceId: null,
    })
    expect(http.get).not.toHaveBeenCalled()
  })
})
