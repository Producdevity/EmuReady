import { act, renderHook, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ReportFiltersSchema } from '@/features/reports/browse/shared/report-filters.schemas'
import { UrlProvider } from '@/test/navigation'
import { useAddress } from './useAddress'
import { useFilterState } from './useFilterState'

vi.mock('next/navigation', () => import('@/test/navigation'))

const id = '00000000-0000-4000-a000-00000000000a'
const anyRating = ReportFiltersSchema.parse({ type: 'handheld' })

function openPage(query: string) {
  window.history.pushState(null, '', `/listings${query}`)
  const steps = window.history.length
  const { result } = renderHook(
    () => {
      const [openCount, setOpenCount] = useState(0)
      const address = useAddress({ openCount, closeTop: () => setOpenCount(openCount - 1) })
      return { openCount, setOpenCount, address, ...useFilterState(address, 'handheld') }
    },
    { wrapper: UrlProvider },
  )
  return { page: result, stepsAdded: () => window.history.length - steps }
}

async function goBack() {
  await act(async () => {
    const popped = new Promise((resolve) =>
      window.addEventListener('popstate', resolve, { once: true }),
    )
    window.history.back()
    await popped
  })
}

describe('filters and the browser history', () => {
  beforeEach(() => window.history.pushState(null, '', '/before'))

  it('adds a step for a choice, returns to the first page and undoes it with Back', async () => {
    const { page, stepsAdded } = openPage(`?systemIds=${id}&page=4&sort=rating`)

    act(() => page.current.change({ ...page.current.filters, minRating: 2 }))
    expect(window.location.search).toBe(`?sort=rating&systemIds=${id}&minRating=2`)
    expect(page.current.address.isChosen).toBe(true)
    expect(stepsAdded()).toBe(1)

    await goBack()
    expect(page.current.filters.minRating).toBe(8)
    expect(window.location.search).toBe(`?systemIds=${id}&page=4&sort=rating`)
    expect(page.current.address.isChosen).toBe(false)
  })

  it('adds nothing when the choice changes nothing', () => {
    const { page, stepsAdded } = openPage('')
    act(() => page.current.change(anyRating))
    expect(stepsAdded()).toBe(0)
  })

  it('makes one step of a whole move of the slider', async () => {
    const { page, stepsAdded } = openPage('')

    for (const minRating of [7, 6, 5]) {
      act(() => page.current.changeGradually({ ...anyRating, minRating }))
      expect(page.current.filters.minRating).toBe(minRating)
    }
    expect(page.current.applied.minRating).toBe(8)
    expect(stepsAdded()).toBe(0)
    await waitFor(() => expect(page.current.applied.minRating).toBe(5))
    expect(window.location.search).toBe('')

    act(() => page.current.finishChange())
    expect(window.location.search).toBe('?minRating=5')
    expect(page.current.applied.minRating).toBe(5)
    expect(stepsAdded()).toBe(1)
  })

  it('finishes typing by itself after a pause', async () => {
    const { page, stepsAdded } = openPage('')
    act(() => page.current.changeGradually({ ...anyRating, search: 'zel' }))
    act(() => page.current.changeGradually({ ...anyRating, search: 'zelda' }))

    await waitFor(() => expect(window.location.search).toBe('?search=zelda'), { timeout: 2000 })
    expect(stepsAdded()).toBe(1)
  })

  it('closes an open panel with Back before it undoes the choice made in it', async () => {
    const { page } = openPage('')
    act(() => page.current.setOpenCount(1))
    act(() => page.current.change({ ...anyRating, systemIds: [id] }))
    expect(page.current.openCount).toBe(1)

    await goBack()
    expect(page.current.openCount).toBe(0)
    expect(page.current.filters.systemIds).toEqual([id])

    await goBack()
    expect(page.current.filters.systemIds).toEqual([])
    expect(window.location.pathname).toBe('/listings')
  })

  it('closes the panel in the sheet first, then the sheet', async () => {
    const { page } = openPage('')
    act(() => page.current.setOpenCount(1))
    act(() => page.current.setOpenCount(2))

    await goBack()
    expect(page.current.openCount).toBe(1)
    await goBack()
    expect(page.current.openCount).toBe(0)
    expect(window.location.pathname).toBe('/listings')
  })

  it('leaves no dead step behind when a panel is closed on the page', async () => {
    const { page } = openPage('')
    act(() => page.current.setOpenCount(1))
    act(() => page.current.setOpenCount(0))

    await goBack()
    await waitFor(() => expect(window.location.pathname).toBe('/before'))
  })
})
