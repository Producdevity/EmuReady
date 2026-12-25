import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { TRPCClientError, type TRPCLink } from '@trpc/client'
import { observable } from '@trpc/server/observable'
import { type PropsWithChildren } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GetReportHistorySchema } from '@/features/reports/history/shared/history.schemas'
import { api } from '@/lib/api'
import { UrlProvider } from '@/test/navigation'
import { type AppRouter, type RouterInput, type RouterOutput } from '@/types/trpc'
import { ApprovalStatus } from '@orm'
import { ReportHistory } from './ReportHistory'

vi.mock('next/navigation', () => import('@/test/navigation'))

const requests: RouterInput['reportHistory']['get'][] = []
const rawRequests: unknown[] = []
const heldResponses: (() => void)[] = []
let failQuery = false
let emptyResult = false
let holdQuery = false
let total = 21

function countsOf(byStatus: Record<ApprovalStatus, number>) {
  return { total: Object.values(byStatus).reduce((sum, count) => sum + count, 0), byStatus }
}

function wrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const link: TRPCLink<AppRouter> =
    () =>
    ({ op }) =>
      observable((observer) => {
        if (op.path === 'reportHistory.counts') {
          const counts: RouterOutput['reportHistory']['counts'] = {
            handheld: countsOf({ APPROVED: 18, PENDING: 2, REJECTED: 1 }),
            pc: countsOf({ APPROVED: 4, PENDING: 0, REJECTED: 0 }),
          }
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
                    rejectionReason:
                      status === ApprovalStatus.REJECTED ? 'Driver version is missing' : null,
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
        <QueryClientProvider client={queryClient}>
          <UrlProvider>{props.children}</UrlProvider>
        </QueryClientProvider>
      </api.Provider>
    )
  }
}

function renderHistory() {
  render(<ReportHistory renderEdit={({ id }) => <a href={`/${id}`}>Edit report</a>} />, {
    wrapper: wrapper(),
  })
}

beforeEach(() => {
  window.history.replaceState(null, '', '/profile?tab=reports')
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
  it('says what can be done with each report', async () => {
    renderHistory()
    await screen.findByText('Handheld game 1')
    const [pending, approved, rejected] = screen.getAllByRole('listitem')
    expect(within(approved).getByText('Perfect')).toBeInTheDocument()
    expect(within(pending).getByText('Waiting for review')).toBeInTheDocument()
    expect(within(pending).getByRole('link', { name: 'Edit report' })).toBeInTheDocument()
    expect(within(rejected).getByText('Rejected: Driver version is missing')).toBeInTheDocument()
    expect(within(rejected).getByRole('link', { name: 'Add a corrected report' })).toHaveAttribute(
      'href',
      '/listings/new?gameId=00000000-0000-4000-a000-000000000102',
    )
    expect(screen.getAllByText('Nintendo Switch 2, AYN Odin 2, NX')).toHaveLength(3)
    expect(screen.getAllByRole('link', { name: 'Edit report' })).toHaveLength(1)
    expect(await screen.findByRole('tab', { name: /Handheld.*21/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Waiting for review 2' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Approved 18' }))
    await waitFor(() => expect(requests.at(-1)?.status).toBe(ApprovalStatus.APPROVED))
    expect(requests.at(-1)).toMatchObject({ kind: 'handheld', page: 1 })
    expect(rawRequests.at(-1)).not.toHaveProperty('userId')
  })

  it('links only reports whose page the author can open', async () => {
    renderHistory()
    await screen.findByText('Handheld game 1')
    const rows = Object.values(ApprovalStatus).map((status, index) => ({
      isLinked: screen.queryByRole('link', { name: `Handheld game ${index + 1}` }) !== null,
      status,
    }))
    for (const row of rows) expect(row.isLinked).toBe(row.status !== ApprovalStatus.REJECTED)
  })

  it('keeps the report list and pagination focus while the next page is pending', async () => {
    renderHistory()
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
    renderHistory()
    await screen.findByText('Handheld game 1')
    fireEvent.click(screen.getAllByRole('button', { name: 'Go to next page' })[0])
    await waitFor(() => expect(requests.at(-1)?.page).toBe(2))
    fireEvent.click(screen.getByRole('tab', { name: /PC/ }))
    await screen.findByText('PC game 1')
    expect(requests.at(-1)).toMatchObject({ kind: 'pc', page: 1 })
    fireEvent.click(screen.getAllByRole('button', { name: 'Go to next page' })[0])
    await waitFor(() => expect(requests.at(-1)?.page).toBe(2))
    fireEvent.click(screen.getByRole('button', { name: /^Rejected/ }))
    await waitFor(() =>
      expect(requests.at(-1)).toMatchObject({
        kind: 'pc',
        status: ApprovalStatus.REJECTED,
        page: 1,
      }),
    )
  })

  it('debounces title searches and keeps filtered results on the first page', async () => {
    renderHistory()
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

  it('opens the kind, status, search and page of the address', async () => {
    window.history.replaceState(
      null,
      '',
      '/profile?tab=reports&kind=pc&status=APPROVED&search=Mario&page=2',
    )
    renderHistory()
    await screen.findByText('PC game 1')
    expect(requests).toEqual([
      { kind: 'pc', status: ApprovalStatus.APPROVED, search: 'Mario', page: 2, limit: 10 },
    ])

    fireEvent.click(screen.getByRole('button', { name: /^Rejected/ }))
    await waitFor(() => expect(requests.at(-1)?.status).toBe(ApprovalStatus.REJECTED))
    expect(window.location.search).toBe('?tab=reports&kind=pc&status=REJECTED&search=Mario')
  })

  it('shows an empty archive without a loading or error state', async () => {
    emptyResult = true
    renderHistory()
    await screen.findByText('No Handheld Reports yet')
    expect(screen.getByRole('link', { name: 'Add a Handheld Report' })).toHaveAttribute(
      'href',
      '/listings/new',
    )
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Rejected/ }))
    await screen.findByText('No reports found')
  })

  it.each(['handheld', 'pc'] as const)(
    'recovers the last available %s page when reports are removed between page requests',
    async (kind) => {
      renderHistory()
      await screen.findByText('Handheld game 1')
      if (kind === 'pc') {
        fireEvent.click(screen.getByRole('tab', { name: /PC/ }))
        await screen.findByText('PC game 1')
      }
      total = 10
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
    renderHistory()
    await screen.findByRole('alert')
    expect(screen.queryByText('No reports yet')).not.toBeInTheDocument()
    failQuery = false
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await screen.findByText('Handheld game 1')
  })
})
