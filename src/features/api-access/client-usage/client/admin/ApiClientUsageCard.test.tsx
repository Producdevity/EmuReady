import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiClientUsageCard } from './ApiClientUsageCard'

const mocks = vi.hoisted(() => ({ clients: vi.fn(), endpoints: vi.fn() }))

vi.mock('@/lib/api', () => ({
  api: {
    apiClientUsage: {
      clients: { useQuery: mocks.clients },
      endpoints: { useQuery: mocks.endpoints },
    },
  },
}))

beforeEach(() => {
  mocks.clients.mockReturnValue({
    data: [
      { client: 'GameNative', calls: 41250, lastCalledOn: '2026-12-21' },
      { client: 'okhttp', calls: 9300, lastCalledOn: '2026-12-20' },
    ],
  })
  mocks.endpoints.mockReturnValue({
    data: [{ endpoint: '/api/mobile/trpc/games.get', calls: 41000, lastCalledOn: '2026-12-21' }],
  })
})

describe('ApiClientUsageCard', () => {
  it('lists the apps and loads the endpoints of an app when it is opened', () => {
    render(<ApiClientUsageCard />)
    expect(
      screen.getByRole('row', { name: `GameNative ${(41250).toLocaleString()} Dec 21, 2026` }),
    ).toBeVisible()
    expect(mocks.endpoints).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'GameNative' }))
    expect(mocks.endpoints).toHaveBeenLastCalledWith({ client: 'GameNative' })
    expect(
      screen.getByRole('row', {
        name: `/api/mobile/trpc/games.get ${(41000).toLocaleString()} Dec 21, 2026`,
      }),
    ).toBeVisible()
  })

  it('says so when nothing has been counted', () => {
    mocks.clients.mockReturnValue({ data: [] })
    render(<ApiClientUsageCard />)
    expect(screen.getByText('No API calls counted yet.')).toBeVisible()
  })

  it('says so when the totals could not load', () => {
    mocks.clients.mockReturnValue({ isError: true })
    render(<ApiClientUsageCard />)
    expect(screen.getByText('API usage could not load.')).toBeVisible()
  })
})
