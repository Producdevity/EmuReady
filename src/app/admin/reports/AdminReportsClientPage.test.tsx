import { render } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import AdminReportsClientPage from './AdminReportsClientPage'
import type * as Orm from '@orm'

const mocks = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  listingReportsGet: vi.fn(),
  pcListingReportsGet: vi.fn(),
}))

vi.mock('@orm', async () => ({ ...(await vi.importActual<typeof Orm>('@orm')) }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => mocks.searchParams,
}))
vi.mock('./components/ReportDetailsModal', () => ({ default: () => null }))
vi.mock('./components/ReportStatusModal', () => ({ default: () => null }))
vi.mock('@/app/admin/users/components/UserDetailsModal', () => ({ default: () => null }))
vi.mock('@/lib/api', () => {
  const query = { useQuery: () => ({ data: undefined, isPending: false }) }
  const mutation = { useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) }
  return {
    api: {
      useUtils: () => ({}),
      users: { me: query },
      listingReports: {
        get: { useQuery: mocks.listingReportsGet },
        stats: query,
        delete: mutation,
        updateStatus: mutation,
      },
      pcListingReports: {
        get: { useQuery: mocks.pcListingReportsGet },
        stats: query,
        delete: mutation,
        updateStatus: mutation,
      },
    },
  }
})

beforeEach(() => {
  mocks.listingReportsGet.mockReset().mockReturnValue({ data: undefined, isPending: false })
  mocks.pcListingReportsGet.mockReset().mockReturnValue({ data: undefined, isPending: false })
})

it('opens PC reports when the link asks for them', () => {
  mocks.searchParams = new URLSearchParams('type=pc&search=Elden+Ring')

  render(<AdminReportsClientPage />)

  expect(mocks.pcListingReportsGet).toHaveBeenLastCalledWith(
    expect.objectContaining({ search: 'Elden Ring' }),
    { enabled: true },
  )
  expect(mocks.listingReportsGet).toHaveBeenLastCalledWith(expect.anything(), { enabled: false })
})

it('opens handheld reports by default', () => {
  mocks.searchParams = new URLSearchParams()

  render(<AdminReportsClientPage />)

  expect(mocks.listingReportsGet).toHaveBeenLastCalledWith(expect.anything(), { enabled: true })
  expect(mocks.pcListingReportsGet).toHaveBeenLastCalledWith(expect.anything(), { enabled: false })
})
