import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createAdminUser, createViewer, onePage, TEST_USER_ID } from '@/test/admin-users'
import { createApiWrapper } from '@/test/api'
import { ReportReason, ReportStatus, Role, TrustAction } from '@orm'
import UserRecordClientPage from './UserRecordClientPage'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ push: vi.fn() }),
}))

const profile = vi.fn<(input: unknown) => unknown>()
const adjust = vi.fn<(input: unknown) => unknown>()
const banStatus = vi.fn<(input: unknown) => unknown>()

const EMPTY_LIST = { items: [], pagination: { ...onePage(0), pages: 0 } }

interface PageOptions {
  tab?: string
  role?: Role
  isBanned?: boolean
}

function renderPage({ tab = '', role = Role.SUPER_ADMIN, isBanned = false }: PageOptions = {}) {
  window.history.replaceState(null, '', `/admin/users/${TEST_USER_ID}${tab && `?tab=${tab}`}`)
  render(
    <ConfirmDialogProvider>
      <UserRecordClientPage userId={TEST_USER_ID} />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'users.me': () => createViewer(role),
        'users.get': () => ({ users: [createAdminUser({ isBanned })], pagination: onePage(1) }),
        'users.getUserById': profile,
        'userBans.checkUserBanStatus': banStatus,
        'adminEntitlements.listByUser': () => [],
        'trust.adjustTrustScore': adjust,
        'listingReports.getUserReportStats': () => ({ totalReports: 3, reportedListingsCount: 2 }),
        'listingReports.getUserReports': () => ({
          reports: [
            {
              id: 'flag',
              listingType: 'pc',
              listingId: 'report',
              gameTitle: 'Skate 3',
              reason: ReportReason.SPAM,
              status: ReportStatus.DISMISSED,
              description: null,
              createdAt: new Date('2026-12-01'),
              reportedBy: { name: 'sable' },
              reviewedBy: null,
              reviewNotes: null,
            },
          ],
          pagination: onePage(1),
        }),
      }),
    },
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  adjust.mockResolvedValue({ success: true })
  banStatus.mockResolvedValue({
    isBanned: true,
    ban: {
      reason: 'Spam',
      bannedAt: new Date('2026-12-01'),
      expiresAt: null,
      bannedBy: { name: 'Osei', email: 'osei@emuready.test' },
      user: { email: 'kofi@emuready.test' },
    },
  })
  profile.mockResolvedValue({
    userBadges: [],
    _count: { listings: 0, pcListings: 0 },
    listings: EMPTY_LIST,
    pcListings: EMPTY_LIST,
    filterOptions: { devices: [], emulators: [] },
    trustActionLogs: {
      items: [
        {
          id: 'log',
          action: TrustAction.LISTING_APPROVED,
          weight: 6,
          createdAt: new Date('2026-12-01'),
        },
      ],
      pagination: onePage(1),
    },
  })
})

it('opens the reports for an unknown tab in the address', async () => {
  renderPage({ tab: 'nothing' })

  expect(await screen.findByRole('heading', { level: 1, name: 'kofi' })).toBeInTheDocument()
  expect(await screen.findByText('No Handheld Reports yet')).toBeInTheDocument()
  expect(banStatus).not.toHaveBeenCalled()
})

it('counts the flags and the reports they are on', async () => {
  renderPage()

  expect(await screen.findByText('3 on 2 reports')).toBeInTheDocument()
})

it('shows an active ban and does not offer another one', async () => {
  renderPage({ isBanned: true })

  expect(await screen.findByText('Reason: Spam')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Ban user' })).not.toBeInTheDocument()
})

it('says that the user is banned when the details fail to load', async () => {
  banStatus.mockRejectedValue(new Error('Down'))
  renderPage({ isBanned: true })

  expect(await screen.findByText('The details of the ban could not be loaded.')).toBeInTheDocument()
  expect(screen.getByText('This user is banned')).toBeInTheDocument()
})

it('changes trust with a reason', async () => {
  renderPage({ tab: 'trust' })
  await userEvent.click(await screen.findByRole('button', { name: '+10' }))
  expect(screen.getByRole('button', { name: 'Change trust by +10' })).toBeDisabled()
  await userEvent.type(screen.getByRole('textbox', { name: /Reason/ }), 'Tested 40 games')
  await userEvent.click(screen.getByRole('button', { name: 'Change trust by +10' }))

  await waitFor(() =>
    expect(adjust).toHaveBeenCalledWith({
      userId: TEST_USER_ID,
      adjustment: 10,
      reason: 'Tested 40 games',
    }),
  )
})

it('shows the trust log without the form below Super Admin', async () => {
  renderPage({ tab: 'trust', role: Role.ADMIN })

  expect(await screen.findByText('Report was approved')).toBeInTheDocument()
  expect(screen.queryByRole('textbox', { name: /Reason/ })).not.toBeInTheDocument()
})

it('lists flags on reports of the user', async () => {
  renderPage()
  await screen.findByRole('heading', { level: 1, name: 'kofi' })
  await userEvent.click(screen.getByRole('tab', { name: 'Flags' }))

  const flag = await screen.findByRole('link', { name: /Skate 3/ })
  expect(flag).toHaveAttribute('href', '/pc-listings/report')
  expect(within(flag).getByText('Dismissed')).toBeInTheDocument()
  expect(window.location.search).toBe('?tab=flags')
})
