import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { PageSearch } from './PageSearch'

const { push, trackSearch } = vi.hoisted(() => ({ push: vi.fn(), trackSearch: vi.fn() }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/lib/analytics', () => ({ trackSearch }))
vi.mock('@/lib/api', () => ({
  api: {
    games: { search: { useQuery: () => ({ isFetching: true }) } },
    devices: { get: { useQuery: () => ({ isFetching: true }) } },
    emulators: { get: { useQuery: () => ({ isFetching: true }) } },
  },
}))

afterEach(() => vi.unstubAllGlobals())

it('searches in the page with a mouse', () => {
  render(<PageSearch location="home" />)
  expect(screen.getByRole('combobox')).toBeInTheDocument()
})

it('searches in a dialog on a touch screen', async () => {
  vi.stubGlobal('matchMedia', (query: string) =>
    Object.assign(new EventTarget(), { matches: query === '(pointer: coarse)', media: query }),
  )
  render(<PageSearch location="home" />)
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Search games, devices and emulators' }))
  const field = screen.getByRole('combobox')
  await waitFor(() => expect(field).toHaveFocus())
  fireEvent.change(field, { target: { value: 'zelda' } })
  fireEvent.submit(field)

  expect(trackSearch).toHaveBeenCalledExactlyOnceWith('zelda', 'home')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
