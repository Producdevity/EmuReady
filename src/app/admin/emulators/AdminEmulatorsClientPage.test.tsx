import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { isDeepEqual } from 'remeda'
import { beforeEach, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import toast from '@/lib/toast'
import { createApiWrapper } from '@/test/api'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'
import AdminEmulatorsClientPage from './AdminEmulatorsClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/admin/emulators',
}))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const remove = vi.fn().mockResolvedValue({ success: true })
const reportCounts = vi.fn<(input: unknown) => unknown>()
const stats = vi.fn().mockResolvedValue({ total: 99, withListings: 41, withSystems: 17 })

beforeEach(() => {
  vi.clearAllMocks()
  reportCounts.mockImplementation((input) =>
    isDeepEqual(input, { id: 'azahar' })
      ? { listings: 12, pcListings: 1 }
      : { listings: 0, pcListings: 0 },
  )
})

function emulator(id: string, name: string, listings: number) {
  return {
    id,
    name,
    logo: null,
    officialUrl: 'https://example.org',
    repositoryUrl: null,
    androidGithubRepoUrl: null,
    systems: [{ id: 'switch', name: 'Nintendo Switch', key: 'nintendo_switch' }],
    _count: { listings, pcListings: 0, systems: 1 },
  }
}

function mount(role: Role, permissions: string[]) {
  const ApiWrapper = createApiWrapper({
    'users.me': vi.fn().mockResolvedValue({ id: 'viewer', role, permissions }),
    'emulators.stats': stats,
    'emulators.getForAdmin': vi.fn().mockResolvedValue({
      emulators: [emulator('eden', 'Eden', 0), emulator('azahar', 'Azahar', 12)],
      pagination: { total: 2, pages: 1, page: 1, offset: 0, limit: 20 },
    }),
    'emulators.delete': remove,
    'emulators.reportCounts': reportCounts,
  })
  render(
    <ApiWrapper>
      <ConfirmDialogProvider>
        <AdminEmulatorsClientPage />
      </ConfirmDialogProvider>
    </ApiWrapper>,
  )
}

async function chooseDelete(name: string) {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: `Actions for ${name}` }))
  await user.click(await screen.findByRole('button', { name: 'Delete' }))
  return user
}

it('hides the totals without the permission for statistics', async () => {
  mount(Role.ADMIN, [PERMISSIONS.MANAGE_EMULATORS])

  expect(await screen.findByText('Eden')).toBeVisible()
  expect(screen.queryByText('with systems')).not.toBeInTheDocument()
  expect(stats).not.toHaveBeenCalled()
})

it('deletes an emulator without reports after a question', async () => {
  mount(Role.ADMIN, [PERMISSIONS.MANAGE_EMULATORS])
  const user = await chooseDelete('Eden')

  const dialog = await screen.findByRole('alertdialog', { name: 'Delete Eden?' })
  await user.click(within(dialog).getByRole('button', { name: 'Delete emulator' }))
  await waitFor(() => expect(remove).toHaveBeenCalledExactlyOnceWith({ id: 'eden' }))
})

it('explains why an emulator with reports stays', async () => {
  mount(Role.ADMIN, [PERMISSIONS.MANAGE_EMULATORS])
  await chooseDelete('Azahar')

  expect(
    await screen.findByText(/^12 Handheld Reports and 1 PC Report for this emulator/),
  ).toBeVisible()
  expect(remove).not.toHaveBeenCalled()
})

it('explains why an emulator with only PC Reports stays', async () => {
  reportCounts.mockReturnValue({ listings: 0, pcListings: 3 })
  mount(Role.ADMIN, [PERMISSIONS.MANAGE_EMULATORS])
  await chooseDelete('Eden')

  expect(await screen.findByText(/^3 PC Reports for this emulator/)).toBeVisible()
  expect(remove).not.toHaveBeenCalled()
})

it('asks nothing when the reports cannot be counted', async () => {
  reportCounts.mockImplementation(() => {
    throw new Error('Database unavailable')
  })
  mount(Role.ADMIN, [PERMISSIONS.MANAGE_EMULATORS])
  await chooseDelete('Eden')

  await waitFor(() => expect(toast.error).toHaveBeenCalledOnce())
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
})

it('shows developers only the settings of their emulators', async () => {
  const user = userEvent.setup()
  mount(Role.DEVELOPER, [PERMISSIONS.MANAGE_EMULATORS, PERMISSIONS.MANAGE_CUSTOM_FIELDS])

  expect(await screen.findByRole('heading', { name: 'My emulators' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Add emulator' })).not.toBeInTheDocument()
  await user.click(await screen.findByRole('button', { name: 'Actions for Eden' }))
  expect(await screen.findByRole('link', { name: 'Settings' })).toHaveAttribute(
    'href',
    '/admin/emulators/eden/custom-fields',
  )
  expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
})
