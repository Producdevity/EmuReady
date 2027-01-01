import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { endOfDay } from 'date-fns'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAdminUser, createViewer, onePage, TEST_USER_ID } from '@/test/admin-users'
import { createApiWrapper } from '@/test/api'
import { ReportReason, ReportStatus, Role } from '@orm'
import AdminUserBansClientPage from './AdminUserBansClientPage'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

const BAN = {
  id: 'ban',
  userId: TEST_USER_ID,
  reason: 'Vote manipulation',
  notes: '31 votes in one hour',
  isActive: true,
  votesNullified: true,
  bannedAt: new Date('2026-12-22'),
  expiresAt: null,
  unbannedAt: null,
  bannedBy: { id: 'osei', name: 'Osei', email: 'osei@emuready.test' },
  unbannedBy: null,
  user: createAdminUser({ name: 'pixelmoss' }),
}
const FLAG = {
  id: 'flag',
  listingType: 'handheld',
  listingId: 'report',
  gameTitle: 'Cuphead',
  reason: ReportReason.SPAM,
  description: null,
  status: ReportStatus.PENDING,
  reportedBy: { name: 'tarn' },
  reviewedBy: null,
  reviewNotes: null,
  createdAt: new Date('2026-12-20'),
}
const list = vi.fn<(input: unknown) => unknown>()
const create = vi.fn<(input: unknown) => unknown>()
const lift = vi.fn<(input: unknown) => unknown>()
const archive = vi.fn<(input: unknown) => unknown>()

interface PageOptions {
  address?: string
  role?: Role
  user?: ReturnType<typeof createAdminUser>
}

function renderPage({
  address = '/admin/user-bans',
  role = Role.ADMIN,
  user = createAdminUser(),
}: PageOptions = {}) {
  window.history.replaceState(null, '', address)
  render(<AdminUserBansClientPage />, {
    wrapper: createApiWrapper({
      'users.me': () => createViewer(role),
      'users.get': () => ({ users: [user], pagination: onePage(1) }),
      'userBans.get': list,
      'userBans.stats': () => ({
        total: 83,
        active: 27,
        permanent: 19,
        expired: 44,
        temporary: 52,
      }),
      'listingReports.getUserReports': () => ({ reports: [FLAG], pagination: onePage(7) }),
      'userBans.create': create,
      'userBans.lift': lift,
      'userBans.delete': archive,
    }),
  })
}

async function openMenu() {
  await userEvent.click(
    await screen.findByRole('button', { name: 'Actions for the ban of pixelmoss' }),
  )
  return within(await screen.findByRole('dialog', { name: 'Actions for the ban of pixelmoss' }))
}

beforeEach(() => {
  vi.clearAllMocks()
  list.mockResolvedValue({ bans: [BAN], pagination: onePage(1) })
  create.mockResolvedValue(BAN)
  lift.mockResolvedValue(BAN)
  archive.mockResolvedValue(BAN)
})

it.each([
  { address: '/admin/user-bans', bans: 'active bans', status: 'active' },
  { address: '/admin/user-bans?status=all', bans: 'all bans', status: undefined },
])('asks the server for $bans at $address', async ({ address, status }) => {
  renderPage({ address })
  await screen.findByText('pixelmoss')
  expect(list).toHaveBeenLastCalledWith(
    status
      ? expect.objectContaining({ status })
      : expect.not.objectContaining({ status: expect.anything() }),
  )
})

it('lifts a ban with the note', async () => {
  renderPage()
  const menu = await openMenu()
  await userEvent.click(menu.getByRole('button', { name: 'Lift ban' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'Lift the ban of pixelmoss?' }))
  await userEvent.type(dialog.getByRole('textbox'), 'Appeal accepted')
  await userEvent.click(dialog.getByRole('button', { name: 'Lift ban' }))

  await waitFor(() => expect(lift).toHaveBeenCalledWith({ id: 'ban', notes: 'Appeal accepted' }))
})

it('archives only after the name was entered, and only for admins', async () => {
  renderPage()
  const menu = await openMenu()
  await userEvent.click(menu.getByRole('button', { name: 'Archive' }))
  const dialog = within(
    await screen.findByRole('dialog', { name: 'Archive the ban of pixelmoss?' }),
  )
  expect(dialog.getByText(/This also lifts the ban/)).toBeInTheDocument()
  expect(dialog.getByRole('button', { name: 'Archive ban' })).toBeDisabled()
  await userEvent.type(dialog.getByRole('textbox'), 'pixelmoss')
  await userEvent.click(dialog.getByRole('button', { name: 'Archive ban' }))

  await waitFor(() => expect(archive).toHaveBeenCalledWith({ id: 'ban' }))
})

it('hides archiving from moderators', async () => {
  renderPage({ role: Role.MODERATOR })
  const menu = await openMenu()

  expect(menu.getByRole('button', { name: 'Lift ban' })).toBeInTheDocument()
  expect(menu.queryByRole('button', { name: 'Archive' })).not.toBeInTheDocument()
})

it('shows the details of a ban', async () => {
  renderPage()
  const menu = await openMenu()
  await userEvent.click(menu.getByRole('button', { name: 'View details' }))
  const dialog = within(await screen.findByRole('dialog', { name: 'Ban of pixelmoss' }))

  expect(dialog.getByText('31 votes in one hour')).toBeInTheDocument()
  expect(await dialog.findByRole('heading', { name: 'Flags on reports, 7' })).toBeInTheDocument()
  expect(dialog.getByRole('link', { name: /Cuphead/ })).toHaveTextContent(
    'Handheld Report, Spam, flagged by tarn',
  )
  expect(dialog.getByRole('link', { name: 'View all flags' })).toBeInTheDocument()
  expect(dialog.getByText(/@.*, User$/)).toBeInTheDocument()
})

describe('banning from a link', () => {
  const address = `/admin/user-bans?action=ban&userId=${TEST_USER_ID}`

  it('opens the form for the user and bans until the end of the last day', async () => {
    renderPage({ address, user: createAdminUser({ name: null }) })
    const dialog = within(await screen.findByRole('dialog', { name: 'Ban user' }))
    expect(await dialog.findByText('kofi@emuready.test')).toBeInTheDocument()
    expect(dialog.queryByRole('combobox', { name: 'User' })).not.toBeInTheDocument()

    await userEvent.click(dialog.getByRole('button', { name: 'Spam' }))
    await userEvent.click(
      dialog.getByRole('switch', { name: 'Do not count the votes of this user' }),
    )
    await userEvent.click(dialog.getByRole('button', { name: 'Ban user' }))

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ userId: TEST_USER_ID, reason: 'Spam', nullifyVotes: true }),
      ),
    )
    const [input] = create.mock.calls[0]
    const { expiresAt } = input as { expiresAt: Date }
    expect(expiresAt).toEqual(endOfDay(expiresAt))
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now())
  })

  it('says what a ban does and ends it at the chosen time', async () => {
    renderPage({ address })
    const dialog = within(await screen.findByRole('dialog', { name: 'Ban user' }))
    await dialog.findByText('kofi')
    expect(dialog.getByText(/no longer see the reports, comments and profile/)).toBeVisible()
    expect(dialog.getByText(/Trust from these votes is reversed/)).toBeVisible()
    const nextYear = new Date().getFullYear() + 1
    fireEvent.change(dialog.getByLabelText(/Last day/), { target: { value: `${nextYear}-02-03` } })
    fireEvent.change(dialog.getByLabelText(/^Until/, { selector: 'input[type=time]' }), {
      target: { value: '18:30' },
    })
    await userEvent.click(dialog.getByRole('button', { name: 'Spam' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Ban user' }))

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ expiresAt: new Date(nextYear, 1, 3, 18, 30, 59, 999) }),
      ),
    )
  })

  it('bans permanently without an end', async () => {
    renderPage({ address })
    const dialog = within(await screen.findByRole('dialog', { name: 'Ban user' }))
    await dialog.findByText('kofi')
    await userEvent.click(dialog.getByRole('radio', { name: 'Permanent' }))
    await userEvent.type(dialog.getByRole('textbox', { name: /Reason/ }), 'Harassment')
    await userEvent.click(dialog.getByRole('button', { name: 'Ban user' }))

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ reason: 'Harassment', expiresAt: undefined }),
      ),
    )
  })

  it('says why someone cannot be banned', async () => {
    renderPage({ address, user: createAdminUser({ role: Role.SUPER_ADMIN }) })

    expect(
      await screen.findByText('You cannot ban kofi, who has the role Super Admin.'),
    ).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Spam' }))
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Ban user' }),
    ).toBeDisabled()
  })

  it('takes the request out of the address when the form closes', async () => {
    renderPage({ address: `${address}&status=all` })
    const dialog = within(await screen.findByRole('dialog', { name: 'Ban user' }))
    await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }))

    expect(window.location.search).toBe('?status=all')
  })
})
