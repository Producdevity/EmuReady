import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiClientUsageCard } from './ApiClientUsageCard'

const mocks = vi.hoisted(() => ({ clients: vi.fn(), endpoints: vi.fn(), versions: vi.fn() }))

vi.mock('@/lib/api', () => ({
  api: {
    apiClientUsage: {
      clients: { useQuery: mocks.clients },
      endpoints: { useQuery: mocks.endpoints },
      versions: { useQuery: mocks.versions },
    },
  },
}))

const ENDPOINT = '/api/mobile/trpc/games.get'

beforeEach(() => {
  vi.clearAllMocks()
  mocks.clients.mockReturnValue({
    data: [
      { client: 'GameNative', calls: 41250, lastCalledOn: '2026-12-21' },
      { client: 'okhttp', calls: 9300, lastCalledOn: '2026-12-20' },
    ],
  })
  mocks.endpoints.mockReturnValue({
    data: [{ endpoint: ENDPOINT, calls: 41000, lastCalledOn: '2026-12-21' }],
  })
  mocks.versions.mockReturnValue({
    data: [
      { version: '1.4.2', calls: 40900, lastCalledOn: '2026-12-21' },
      { version: '', calls: 100, lastCalledOn: '2026-12-02' },
    ],
  })
})

describe('ApiClientUsageCard', () => {
  it('lists the apps and loads the endpoints of an app when it is opened', () => {
    render(<ApiClientUsageCard />)
    expect(screen.getByRole('table', { name: 'Apps using the API' })).toBeVisible()
    expect(
      screen.getByRole('row', { name: `GameNative ${(41250).toLocaleString()} Dec 21, 2026` }),
    ).toBeVisible()
    expect(mocks.endpoints).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'GameNative' }))
    expect(mocks.endpoints).toHaveBeenLastCalledWith({ client: 'GameNative' })
    expect(
      screen.getByRole('row', {
        name: `${ENDPOINT} ${(41000).toLocaleString()} Dec 21, 2026`,
      }),
    ).toBeVisible()
  })

  it('loads the versions that call an endpoint when the endpoint is opened', () => {
    render(<ApiClientUsageCard />)
    fireEvent.click(screen.getByRole('button', { name: 'GameNative' }))
    expect(mocks.versions).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: ENDPOINT }))
    expect(mocks.versions).toHaveBeenLastCalledWith({ client: 'GameNative', endpoint: ENDPOINT })
    expect(
      screen.getByRole('row', { name: `1.4.2 ${(40900).toLocaleString()} Dec 21, 2026` }),
    ).toBeVisible()
    expect(screen.getByRole('row', { name: 'No version sent 100 Dec 2, 2026' })).toBeVisible()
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
