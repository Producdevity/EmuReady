import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { UrlProvider } from '@/test/navigation'
import { useCatalogUrl } from './useCatalogUrl'

vi.mock('next/navigation', () => import('@/test/navigation'))

function openCatalog(search: string) {
  window.history.replaceState(null, '', `/devices${search}`)
  return renderHook(
    () =>
      useCatalogUrl({
        path: '/devices',
        detailParam: 'deviceId',
        orders: [
          { value: 'name', label: 'A to Z' },
          { value: 'reports', label: 'Most reports' },
        ],
      }),
    { wrapper: UrlProvider },
  )
}

it('shows the search of an address that was opened later', async () => {
  const { result } = openCatalog('?search=Odin')
  expect(result.current).toMatchObject({ search: 'Odin', searchedText: 'Odin' })

  act(() => window.history.pushState(null, '', '/devices'))
  await waitFor(() => expect(result.current).toMatchObject({ search: '', searchedText: '' }))
})

it('goes back to the first page for another search, order or filter', async () => {
  const { result } = openCatalog('?page=3')

  act(() => result.current.setSearch('Odin'))
  await waitFor(() => expect(window.location.search).toBe('?search=Odin'))

  act(() => result.current.setPage(2))
  act(() => result.current.setOrder('reports'))
  expect(window.location.search).toBe('?search=Odin&order=reports')

  act(() => result.current.setPage(2))
  act(() => result.current.setFilter('socId', 'chip'))
  expect(window.location.search).toBe('?search=Odin&order=reports&socId=chip')
})

it('keeps the search and the order in the link of an entry', () => {
  const { result } = openCatalog('?search=Odin&order=reports')

  expect(result.current.getDetailHref('odin-2')).toBe(
    '/devices?search=Odin&order=reports&deviceId=odin-2',
  )
  expect(result.current.getDetailHref(null)).toBe('/devices?search=Odin&order=reports')
})
