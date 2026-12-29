import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pickChoice } from '@/test/choices'
import { ApiClientUsageCard } from './ApiClientUsageCard'

const mocks = vi.hoisted(() => ({
  clients: vi.fn(),
  endpoints: vi.fn(),
  versions: vi.fn(),
  usedEndpoints: vi.fn(),
  endpointClients: vi.fn(),
  params: new URLSearchParams(),
  changeParams: vi.fn(),
}))

vi.mock('@/lib/api', () => ({
  api: {
    apiClientUsage: {
      clients: { useQuery: mocks.clients },
      endpoints: { useQuery: mocks.endpoints },
      versions: { useQuery: mocks.versions },
      usedEndpoints: { useQuery: mocks.usedEndpoints },
      endpointClients: { useQuery: mocks.endpointClients },
    },
  },
}))

vi.mock('@/hooks/useUrlParams', () => ({
  useUrlParams: () => ({ params: mocks.params, changeParams: mocks.changeParams }),
}))

const ENDPOINT = '/api/mobile/trpc/games.get'

beforeEach(() => {
  vi.clearAllMocks()
  mocks.params = new URLSearchParams()
  mocks.clients.mockReturnValue({
    data: {
      items: [
        { client: 'GameNative', calls: 41250, lastCalledOn: '2026-12-21' },
        { client: 'okhttp', calls: 9300, lastCalledOn: '2026-12-20' },
      ],
      total: 2,
    },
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
  mocks.usedEndpoints.mockReturnValue({
    data: { items: [{ endpoint: ENDPOINT, calls: 41000, lastCalledOn: '2026-12-21' }], total: 1 },
  })
  mocks.endpointClients.mockReturnValue({
    data: {
      items: [{ client: 'GameNative', calls: 40900, lastCalledOn: '2026-12-21' }],
      total: 1,
    },
  })
})

describe('ApiClientUsageCard', () => {
  it('lists the apps and loads the endpoints of an app when it is opened', () => {
    render(<ApiClientUsageCard />)
    expect(screen.getByRole('table', { name: 'Apps using the API' })).toBeVisible()
    expect(mocks.clients).toHaveBeenLastCalledWith({ period: 30, limit: 100 }, expect.anything())
    expect(
      screen.getByRole('row', { name: `GameNative ${(41250).toLocaleString()} Dec 21, 2026` }),
    ).toBeVisible()
    expect(mocks.endpoints).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'GameNative' }))
    expect(mocks.endpoints).toHaveBeenLastCalledWith({ client: 'GameNative', period: 30 })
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
    expect(mocks.versions).toHaveBeenLastCalledWith({
      client: 'GameNative',
      endpoint: ENDPOINT,
      period: 30,
    })
    expect(
      screen.getByRole('row', { name: `1.4.2 ${(40900).toLocaleString()} Dec 21, 2026` }),
    ).toBeVisible()
    expect(screen.getByRole('row', { name: 'No version sent 100 Dec 2, 2026' })).toBeVisible()
  })

  it('says so when nothing has been counted', () => {
    mocks.clients.mockReturnValue({ data: { items: [], total: 0 } })
    render(<ApiClientUsageCard />)
    expect(screen.getByText('No API calls counted yet')).toBeVisible()
  })

  it('says so when the totals could not load', () => {
    mocks.clients.mockReturnValue({ isError: true })
    render(<ApiClientUsageCard />)
    expect(screen.getByText('The API usage could not be loaded')).toBeVisible()
  })

  it('dims the rows of the previous selection until the new ones arrive', () => {
    const { data } = mocks.clients()
    mocks.clients.mockReturnValue({ data, isPlaceholderData: true })
    render(<ApiClientUsageCard />)
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true')
  })

  it('does not call the new selection empty because the previous one was', () => {
    mocks.clients.mockReturnValue({ data: { items: [], total: 0 }, isPlaceholderData: true })
    render(<ApiClientUsageCard />)
    expect(screen.queryByText('No API calls counted yet')).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('says how many apps are shown and loads more on request', () => {
    mocks.clients.mockReturnValue({
      data: {
        items: [{ client: 'GameNative', calls: 5, lastCalledOn: '2026-12-21' }],
        total: 143,
      },
    })
    render(<ApiClientUsageCard />)
    expect(screen.getByText('Showing 1 of 143 apps')).toBeVisible()

    fireEvent.click(screen.getByRole('button', { name: 'Show more apps' }))
    expect(mocks.clients).toHaveBeenLastCalledWith({ period: 30, limit: 200 }, expect.anything())
  })

  it('shows no limit row when every app is listed', () => {
    render(<ApiClientUsageCard />)
    expect(screen.queryByText(/^Showing/)).not.toBeInTheDocument()
  })

  it('reads the period from the address and writes a change back', () => {
    mocks.params = new URLSearchParams('usageDays=90')
    render(<ApiClientUsageCard />)
    expect(mocks.clients).toHaveBeenLastCalledWith({ period: 90, limit: 100 }, expect.anything())
    expect(screen.getByText(/^API calls in the last 90 days/)).toBeVisible()

    pickChoice(screen.getByRole('combobox', { name: 'Period' }), '365 days')
    expect(mocks.changeParams).toHaveBeenCalledOnce()
    const next = new URLSearchParams(mocks.params)
    mocks.changeParams.mock.calls[0][0](next)
    expect(next.get('usageDays')).toBe('365')
  })

  it('keeps an opened app open and starts at the first page when the period changes', () => {
    mocks.clients.mockReturnValue({
      data: { items: [{ client: 'GameNative', calls: 1, lastCalledOn: null }], total: 143 },
    })
    const { rerender } = render(<ApiClientUsageCard />)
    fireEvent.click(screen.getByRole('button', { name: 'GameNative' }))
    fireEvent.click(screen.getByRole('button', { name: 'Show more apps' }))
    expect(mocks.clients).toHaveBeenLastCalledWith({ period: 30, limit: 200 }, expect.anything())

    mocks.params = new URLSearchParams({ usageDays: '90' })
    rerender(<ApiClientUsageCard />)

    expect(mocks.clients).toHaveBeenLastCalledWith({ period: 90, limit: 100 }, expect.anything())
    expect(mocks.endpoints).toHaveBeenLastCalledWith({ client: 'GameNative', period: 90 })
    expect(screen.getByRole('button', { name: ENDPOINT })).toBeVisible()
  })

  it('falls back to 30 days for an unknown period', () => {
    mocks.params = new URLSearchParams('usageDays=7')
    render(<ApiClientUsageCard />)
    expect(mocks.clients).toHaveBeenLastCalledWith({ period: 30, limit: 100 }, expect.anything())
  })

  describe('by endpoint', () => {
    beforeEach(() => {
      mocks.params = new URLSearchParams('usageView=endpoints')
    })

    it('lists the endpoints, then the apps and versions that call one', () => {
      render(<ApiClientUsageCard />)
      expect(mocks.usedEndpoints).toHaveBeenLastCalledWith(
        { period: 30, search: '', limit: 100 },
        expect.anything(),
      )
      expect(mocks.endpointClients).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: ENDPOINT }))
      expect(mocks.endpointClients).toHaveBeenLastCalledWith(
        { endpoint: ENDPOINT, period: 30, limit: 100 },
        expect.anything(),
      )

      fireEvent.click(screen.getByRole('button', { name: 'GameNative' }))
      expect(mocks.versions).toHaveBeenLastCalledWith({
        client: 'GameNative',
        endpoint: ENDPOINT,
        period: 30,
      })
      expect(
        screen.getByRole('row', { name: `1.4.2 ${(40900).toLocaleString()} Dec 21, 2026` }),
      ).toBeVisible()
    })

    it('searches endpoints by name', async () => {
      render(<ApiClientUsageCard />)
      fireEvent.change(screen.getByRole('searchbox', { name: 'Search endpoints' }), {
        target: { value: ' games ' },
      })
      await vi.waitFor(() =>
        expect(mocks.usedEndpoints).toHaveBeenLastCalledWith(
          { period: 30, search: 'games', limit: 100 },
          expect.anything(),
        ),
      )
    })

    it('says so when no endpoint matches the search', async () => {
      mocks.usedEndpoints.mockReturnValue({ data: { items: [], total: 0 } })
      render(<ApiClientUsageCard />)
      fireEvent.change(screen.getByRole('searchbox', { name: 'Search endpoints' }), {
        target: { value: 'nope' },
      })
      expect(await screen.findByText('No endpoints found')).toBeVisible()
    })

    it('says how many endpoints are shown', () => {
      mocks.usedEndpoints.mockReturnValue({
        data: { items: [{ endpoint: ENDPOINT, calls: 1, lastCalledOn: null }], total: 12 },
      })
      render(<ApiClientUsageCard />)
      expect(screen.getByText('Showing 1 of 12 endpoints')).toBeVisible()
      expect(screen.getByRole('button', { name: 'Show more endpoints' })).toBeVisible()
    })
  })
})
