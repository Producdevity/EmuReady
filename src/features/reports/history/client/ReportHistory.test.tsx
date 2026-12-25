import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { TRPCClientError, type TRPCLink } from '@trpc/client'
import { observable } from '@trpc/server/observable'
import { type PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GetReportHistorySchema } from '@/features/reports/history/shared/history.schemas'
import { api } from '@/lib/api'
import { type AppRouter, type RouterInput, type RouterOutput } from '@/types/trpc'
import { ApprovalStatus } from '@orm'
import { ReportHistory } from './ReportHistory'

const requests: RouterInput['reportHistory']['get'][] = []
const rawRequests: unknown[] = []
const heldResponses: (() => void)[] = []
let failQuery = false
let emptyResult = false
let holdQuery = false
let total = 21

function wrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const link: TRPCLink<AppRouter> =
    () =>
    ({ op }) =>
      observable((observer) => {
        if (op.path === 'reportHistory.counts') {
          const counts: RouterOutput['reportHistory']['counts'] = { handheld: 21, pc: 4 }
          queueMicrotask(() => {
            observer.next({ result: { data: counts } })
            observer.complete()
          })
          return
        }
        rawRequests.push(op.input)
        const input = GetReportHistorySchema.parse(op.input)
        requests.push(input)
        let active = true
        function respond() {
          if (!active) return
          if (failQuery) {
            observer.error(TRPCClientError.from<AppRouter>(new Error('Temporarily unavailable')))
            return
          }
          const result: RouterOutput['reportHistory']['get'] = {
            items:
              emptyResult || input.page > Math.ceil(total / input.limit)
                ? []
                : Object.values(ApprovalStatus).map((status, index) => ({
                    id: `00000000-0000-4000-a000-00000000000${index}`,
                    status,
                    game: {
                      id: `00000000-0000-4000-a000-00000000010${index}`,
                      title: `${input.kind === 'pc' ? 'PC' : 'Handheld'} game ${index + 1}`,
                      imageUrl: null,
                      boxartUrl: null,
                      bannerUrl: null,
                      system: {
                        id: '00000000-0000-4000-a000-000000000200',
                        name: 'Nintendo Switch 2',
                        key: null,
                      },
                    },
                    performance: { id: 1, label: 'Perfect', rank: 1, description: null },
                    emulatorName: 'NX',
                    hardwareLabel: input.kind === 'pc' ? 'AMD Ryzen 7, 32 GB' : 'AYN Odin 2',
                    createdAt: new Date('2026-11-01T12:00:00.000Z'),
                  })),
            pagination: {
              total: emptyResult ? 0 : total,
              page: input.page,
              pages: emptyResult ? 0 : Math.ceil(total / input.limit),
              limit: input.limit,
              offset: (input.page - 1) * input.limit,
              hasPreviousPage: input.page > 1,
              hasNextPage: !emptyResult && input.page < Math.ceil(total / input.limit),
            },
          }
          observer.next({ result: { data: result } })
          observer.complete()
        }
        if (holdQuery) heldResponses.push(respond)
        else queueMicrotask(respond)
        return () => {
          active = false
        }
      })
  const client = api.createClient({ links: [link] })
  return function Wrapper(props: PropsWithChildren) {
    return (
      <api.Provider client={client} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}>{props.children}</QueryClientProvider>
      </api.Provider>
    )
  }
}

beforeEach(() => {
  requests.length = 0
  rawRequests.length = 0
  heldResponses.length = 0
  failQuery = false
  emptyResult = false
  holdQuery = false
  total = 21
})

afterEach(() => {
  vi.useRealTimers()
})

describe('private report history', () => {
  it('shows approval labels for past submissions without edit actions', async () => {
    render(<ReportHistory />, { wrapper: wrapper() })
    await screen.findByText('Handheld game 1')
    expect(screen.getAllByText('Approved').some((element) => element.tagName !== 'OPTION')).toBe(
      true,
    )
    expect(screen.getAllByText('Waiting').some((element) => element.tagName !== 'OPTION')).toBe(
      true,
    )
    expect(screen.getAllByText('Rejected').some((element) => element.tagName !== 'OPTION')).toBe(
      true,
    )
    expect(screen.getAllByText('AYN Odin 2, NX')).toHaveLength(3)
    expect(screen.queryByRole('button', { name: /edit|delete/i })).not.toBeInTheDocument()
    expect(await screen.findByRole('tab', { name: /Handheld.*21/ })).toBeInTheDocument()
    expect(requests.at(-1)).toMatchObject({ kind: 'handheld', page: 1 })
    expect(rawRequests.at(-1)).not.toHaveProperty('userId')
  })

  it('links only reports whose page the author can open', async () => {
    render(<ReportHistory />, { wrapper: wrapper() })
    await screen.findByText('Handheld game 1')
    const rows = Object.values(ApprovalStatus).map((status, index) => ({
      isLinked: screen.queryByRole('link', { name: `Handheld game ${index + 1}` }) !== null,
      status,
    }))
    for (const row of rows) expect(row.isLinked).toBe(row.status !== ApprovalStatus.REJECTED)
  })

  it('keeps the report list and pagination focus while the next page is pending', async () => {
    render(<ReportHistory />, { wrapper: wrapper() })
    await screen.findByText('Handheld game 1')
    holdQuery = true
    const next = screen.getAllByRole('button', { name: 'Go to next page' })[0]
    next.focus()
    fireEvent.click(next)
    await waitFor(() => expect(requests.at(-1)?.page).toBe(2))
    expect(screen.getByText('Handheld game 1')).toBeInTheDocument()
    expect(screen.getByRole('list').parentElement).toHaveAttribute('aria-busy', 'true')
    expect(next).toHaveFocus()
    await act(async () => {
      heldResponses.splice(0).forEach((respond) => respond())
    })
    expect(next).toHaveFocus()
    await waitFor(() =>
      expect(screen.getByRole('list').parentElement).toHaveAttribute('aria-busy', 'false'),
    )
  })

  it('resets pagination when switching report type or approval status', async () => {
    render(<ReportHistory />, { wrapper: wrapper() })
    await screen.findByText('Handheld game 1')
    fireEvent.click(screen.getAllByRole('button', { name: 'Go to next page' })[0])
    await waitFor(() => expect(requests.at(-1)?.page).toBe(2))
    fireEvent.click(screen.getByRole('tab', { name: /PC/ }))
    await screen.findByText('PC game 1')
    expect(requests.at(-1)).toMatchObject({ kind: 'pc', page: 1 })
    fireEvent.click(screen.getAllByRole('button', { name: 'Go to next page' })[0])
    await waitFor(() => expect(requests.at(-1)?.page).toBe(2))
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: ApprovalStatus.REJECTED },
    })
    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({
        kind: 'pc',
        status: ApprovalStatus.REJECTED,
        page: 1,
      }),
    )
  })

  it('debounces title searches and keeps filtered results on the first page', async () => {
    render(<ReportHistory />, { wrapper: wrapper() })
    await screen.findByText('Handheld game 1')
    fireEvent.click(screen.getAllByRole('button', { name: 'Go to next page' })[0])
    await waitFor(() => expect(requests.at(-1)?.page).toBe(2))
    vi.useFakeTimers()
    fireEvent.change(screen.getByLabelText('Search titles'), {
      target: { value: 'Ma' },
    })
    expect(screen.queryByRole('button', { name: 'Go to next page' })).not.toBeInTheDocument()
    await act(() => vi.advanceTimersByTimeAsync(299))
    expect(requests.some((input) => input.search === 'Ma')).toBe(false)
    fireEvent.change(screen.getByLabelText('Search titles'), {
      target: { value: 'Mario' },
    })
    await act(() => vi.advanceTimersByTimeAsync(299))
    expect(requests.some((input) => input.search === 'Ma' || input.search === 'Mario')).toBe(false)
    await act(() => vi.advanceTimersByTimeAsync(1))
    expect(requests.at(-1)).toMatchObject({ search: 'Mario', page: 1 })
  })

  it('shows an empty archive without a loading or error state', async () => {
    emptyResult = true
    render(<ReportHistory />, { wrapper: wrapper() })
    await screen.findByText('No reports yet')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: ApprovalStatus.REJECTED },
    })
    await screen.findByText('No reports found')
  })

  it.each(['handheld', 'pc'] as const)(
    'recovers the last available %s page when reports are removed between page requests',
    async (kind) => {
      render(<ReportHistory />, { wrapper: wrapper() })
      await screen.findByText('Handheld game 1')
      if (kind === 'pc') {
        fireEvent.click(screen.getByRole('tab', { name: /PC/ }))
        await screen.findByText('PC game 1')
      }
      total = 20
      fireEvent.click(screen.getAllByRole('button', { name: 'Go to next page' })[0])
      await waitFor(() =>
        expect(requests.some((input) => input.kind === kind && input.page === 2)).toBe(true),
      )
      await waitFor(() => expect(requests.at(-1)).toMatchObject({ kind, page: 1 }))
      await screen.findByText(kind === 'pc' ? 'PC game 1' : 'Handheld game 1')
      expect(screen.queryByText('No reports yet')).not.toBeInTheDocument()
    },
  )

  it('retries a failed history request', async () => {
    failQuery = true
    render(<ReportHistory />, { wrapper: wrapper() })
    await screen.findByRole('alert')
    expect(screen.queryByText('No reports yet')).not.toBeInTheDocument()
    failQuery = false
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await screen.findByText('Handheld game 1')
  })
})
