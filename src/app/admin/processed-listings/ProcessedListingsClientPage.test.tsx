import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { ApprovalStatus, PcOs, Role } from '@orm'
import ProcessedListingsClientPage from './ProcessedListingsClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const reportId = '00000000-0000-4000-a000-000000000001'
const brand = { name: 'Brand' }
const report = {
  id: reportId,
  status: ApprovalStatus.REJECTED,
  createdAt: new Date('2026-12-01T10:00:00Z'),
  processedAt: new Date('2026-12-02T10:00:00Z'),
  processedNotes: 'Driver version is missing',
  processedByUser: { id: 'moderator', name: 'Osei' },
  author: { id: 'author', name: 'LunaPad' },
  game: {
    title: 'Test Game',
    boxartUrl: null,
    bannerUrl: null,
    imageUrl: null,
    system: { name: 'Nintendo Switch', key: null },
  },
  emulator: { name: 'Eden', logo: null },
  performance: { rank: 1, label: 'Perfect', description: null },
}
const kinds = [
  {
    query: '',
    router: 'listings',
    report: { ...report, device: { brand, modelName: 'Odin 2' } },
    hardware: 'Brand Odin 2',
  },
  {
    query: '?type=pc',
    router: 'pcListings',
    report: {
      ...report,
      cpu: { brand, modelName: 'Ryzen 7' },
      gpu: { brand, modelName: 'RTX 4070' },
      memorySize: 32,
      os: PcOs.LINUX,
      osVersion: '',
    },
    hardware: 'Brand RTX 4070',
  },
]

describe.each(kinds)('processed $router', (kind) => {
  const override = vi.fn<(input: unknown) => unknown>()
  const reset = vi.fn<(input: unknown) => unknown>()

  beforeEach(() => {
    override.mockReset().mockReturnValue({ id: reportId })
    reset.mockReset().mockReturnValue({ id: reportId })
    window.history.replaceState(null, '', `/admin/processed-listings${kind.query}`)
    render(<ProcessedListingsClientPage />, {
      wrapper: createApiWrapper({
        'users.me': () => ({ id: 'admin', role: Role.SUPER_ADMIN, permissions: [] }),
        [`${kind.router}.getProcessed`]: () => ({
          [kind.router]: [kind.report],
          pagination: { total: 1, pages: 1, page: 1, limit: 20 },
        }),
        [`${kind.router}.stats`]: () => ({ total: 1, approved: 0, pending: 0, rejected: 1 }),
        [`${kind.router}.overrideStatus`]: override,
        [`${kind.router}.resetToPending`]: reset,
      }),
    })
  })

  it('changes a decision and starts from the earlier note', async () => {
    const user = userEvent.setup()
    expect(await screen.findByText(kind.hardware, { exact: false })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Actions for Test Game' }))
    expect(screen.queryByRole('button', { name: 'Reject instead' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Approve instead' }))
    expect(await screen.findByLabelText('Note, optional')).toHaveValue('Driver version is missing')
    await user.click(screen.getByRole('button', { name: 'Approve report' }))

    await waitFor(() =>
      expect(override).toHaveBeenCalledWith({
        reportId,
        newStatus: ApprovalStatus.APPROVED,
        overrideNotes: 'Driver version is missing',
      }),
    )
  })

  it('returns a report to pending after confirmation', async () => {
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Actions for Test Game' }))
    await user.click(await screen.findByRole('button', { name: 'Return to pending' }))
    expect(reset).not.toHaveBeenCalled()
    await user.click(await screen.findByRole('button', { name: 'Return to pending' }))

    await waitFor(() => expect(reset).toHaveBeenCalledWith({ reportId }))
  })
})
