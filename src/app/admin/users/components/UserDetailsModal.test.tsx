import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { type ApiAnswers, createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'
import UserDetailsModal from './UserDetailsModal'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
vi.mock('./UserEntitlementsPanel', () => ({ default: () => null }))

const MODERATOR = {
  id: 'admin-1',
  role: Role.MODERATOR,
  permissions: [PERMISSIONS.ACCESS_ADMIN_PANEL, PERMISSIONS.VIEW_USER_BANS],
}

function renderModal(answers: ApiAnswers, onClose = vi.fn(), initialTab?: string) {
  render(<UserDetailsModal userId="user-1" isOpen onClose={onClose} initialTab={initialTab} />, {
    wrapper: createApiWrapper({
      'users.me': () => MODERATOR,
      'users.getUserById': () => ({
        id: 'user-1',
        name: 'Alex',
        email: 'alex@example.com',
        role: Role.USER,
        trustScore: 10,
        createdAt: new Date('2026-01-01'),
        userBadges: [],
        _count: { listings: 1, pcListings: 1 },
        filterOptions: { devices: [], emulators: ['A'], pcEmulators: ['B'] },
        listings: {
          items: [
            {
              id: 'one',
              game: { title: 'Handheld game' },
              performance: { label: 'Good' },
              device: { brand: { name: 'Valve' }, modelName: 'Deck' },
            },
          ],
          pagination: { page: 1, pages: 1, total: 1 },
        },
        pcListings: {
          items: [
            {
              id: 'two',
              game: { title: 'PC game' },
              performance: { label: 'Good' },
              cpu: { brand: { name: 'AMD' }, modelName: 'Ryzen' },
              gpu: null,
            },
          ],
          pagination: { page: 1, pages: 1, total: 1 },
        },
      }),
      'userBans.checkUserBanStatus': () => ({ isBanned: false }),
      'listingReports.getUserReportStats': () => ({ totalReports: 0, reportedListingsCount: 0 }),
      'bookmarks.getCounts': () => ({ visibility: 'private' }),
      'gameFollows.getGameFollowCount': () => ({ visibility: 'private' }),
      ...answers,
    }),
  })
}

it('omits the social total when either follow count is hidden', async () => {
  renderModal({
    'users.getUserById': () => ({
      id: 'user-1',
      name: 'Alex',
      role: Role.USER,
      trustScore: 10,
      createdAt: new Date(),
      userBadges: [],
      _count: { followers: null, following: 4 },
    }),
  })

  expect(await screen.findByRole('button', { name: 'Social' })).toBeVisible()
})

it('stays open while a trust score adjustment is saved', async () => {
  const saving = Promise.withResolvers<unknown>()
  const onClose = vi.fn()
  renderModal(
    {
      'users.me': () => ({ ...MODERATOR, role: Role.SUPER_ADMIN }),
      'trust.adjustTrustScore': () => saving.promise,
    },
    onClose,
  )

  fireEvent.change(await screen.findByLabelText('Reason for trust adjustment'), {
    target: { value: 'Helpful reports' },
  })
  fireEvent.change(screen.getByLabelText('Custom trust adjustment value'), {
    target: { value: '5' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }))

  await waitFor(() => expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled())
  expect(screen.queryByRole('button', { name: 'Close modal' })).not.toBeInTheDocument()
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(onClose).not.toHaveBeenCalled()

  await act(async () => saving.resolve({}))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Close' })).toBeEnabled())
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledOnce()
})

it('opens the first tab for an unknown tab in the address', async () => {
  renderModal({}, vi.fn(), 'nonsense')

  expect(await screen.findByText('Handheld game')).toBeInTheDocument()
})

it('shows an active ban to viewers who may see bans', async () => {
  renderModal({
    'userBans.checkUserBanStatus': () => ({
      isBanned: true,
      ban: { reason: 'Spam', bannedBy: { name: 'Mod' }, expiresAt: null },
    }),
  })

  expect(await screen.findByText('Currently Banned')).toBeInTheDocument()
  expect(screen.getByText('Reason: Spam')).toBeInTheDocument()
})

it('leaves ban status out for viewers without ban permission', async () => {
  const checkBanStatus = vi.fn(() => ({ isBanned: false }))
  renderModal({
    'users.me': () => ({
      id: 'developer-1',
      role: Role.DEVELOPER,
      permissions: [PERMISSIONS.ACCESS_ADMIN_PANEL],
    }),
    'userBans.checkUserBanStatus': checkBanStatus,
  })

  expect(await screen.findByText('Alex')).toBeInTheDocument()
  expect(screen.queryByText('Ban Status')).not.toBeInTheDocument()
  expect(checkBanStatus).not.toHaveBeenCalled()
})

it('does not report good standing when the ban check fails', async () => {
  renderModal({
    'userBans.checkUserBanStatus': () => {
      throw new Error('Forbidden')
    },
  })

  expect(await screen.findByText('Ban status unavailable')).toBeInTheDocument()
  expect(screen.queryByText('Account in good standing')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /ban user/i })).not.toBeInTheDocument()
})

it.each([
  {
    tab: 'listings',
    title: 'Handheld game',
    label: 'Handheld Reports',
    href: '/listings/one',
    hardware: 'Valve Deck',
  },
  {
    tab: 'pcListings',
    title: 'PC game',
    label: 'PC Reports',
    href: '/pc-listings/two',
    hardware: 'AMD Ryzen / Integrated Graphics',
  },
])(
  'shows the $label tile and links to the report',
  async ({ tab, title, label, href, hardware }) => {
    renderModal({}, vi.fn(), tab)
    expect((await screen.findByText(title)).closest('a')).toHaveAttribute('href', href)
    expect(screen.getByText(hardware)).toBeVisible()
    expect(screen.getAllByText(label)).toHaveLength(2)
  },
)
