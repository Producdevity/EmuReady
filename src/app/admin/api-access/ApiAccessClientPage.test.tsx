import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { pickChoice } from '@/test/choices'
import { Role } from '@orm'
import ApiAccessClientPage from './ApiAccessClientPage'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

function apiKey(id: string, name: string, isSystemKey = false) {
  return {
    id,
    name,
    prefix: id,
    isSystemKey,
    monthlyQuota: 100,
    weeklyQuota: 20,
    burstQuota: 5,
    requestCount: 1234,
    lastUsedAt: null,
    expiresAt: null,
    revokedAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    user: { id: 'user-1', name: 'Kofi', email: 'kofi@emuready.test', role: Role.DEVELOPER },
  }
}
const rotate = vi.fn<(input: unknown) => unknown>()
const recordList = vi.fn<(input: unknown) => object>()

beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/admin/api-access')
  rotate.mockResolvedValue({ apiKey: apiKey('key-3', 'Discord bot'), plaintext: 'ERK.new.secret' })
})

async function showPage(role: Role) {
  const Wrapper = createApiWrapper({
    'users.me': () => ({ id: 'viewer', role, permissions: [] }),
    'apiKeys.adminStats': () => ({ total: 2, active: 2, system: 1, recentRequests: 9 }),
    'apiKeys.adminList': (input: unknown) => ({
      ...recordList(input),
      keys: [apiKey('key-1', 'Discord bot'), apiKey('key-2', 'Mobile app', true)],
      pagination: {
        page: 1,
        limit: 20,
        total: 2,
        pages: 1,
        offset: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    }),
    'apiKeys.rotate': rotate,
  })
  render(
    <Wrapper>
      <ConfirmDialogProvider>
        <ApiAccessClientPage />
      </ConfirmDialogProvider>
    </Wrapper>,
  )
  await screen.findByText('Discord bot')
}

it('asks before a key is replaced and shows the new one until it is stored', async () => {
  await showPage(Role.ADMIN)
  await userEvent.click(screen.getByRole('button', { name: 'Actions for Discord bot' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Replace key' }))
  const question = await screen.findByRole('alertdialog', { name: 'Replace the key Discord bot?' })
  expect(rotate).not.toHaveBeenCalled()
  await userEvent.click(within(question).getByRole('button', { name: 'Replace key' }))

  const dialog = await screen.findByRole('dialog', { name: 'Copy the key now' })
  expect(within(dialog).getByText('ERK.new.secret')).toBeVisible()
  await userEvent.click(within(dialog).getByRole('button', { name: 'I stored the key' }))
  await waitFor(() => expect(screen.queryByText('ERK.new.secret')).not.toBeInTheDocument())
  expect(rotate).toHaveBeenCalledExactlyOnceWith({ id: 'key-1' })
})

it('offers no changes to a system key below Super Admin', async () => {
  await showPage(Role.ADMIN)
  await userEvent.click(screen.getByRole('button', { name: 'Actions for Mobile app' }))
  const menu = await screen.findByRole('dialog', { name: 'Actions for Mobile app' })
  expect(
    within(menu)
      .getAllByRole('button')
      .map((item) => item.textContent),
  ).toEqual(['Copy start of the key'])
})

it('lets a Super Admin revoke a system key', async () => {
  await showPage(Role.SUPER_ADMIN)
  await userEvent.click(screen.getByRole('button', { name: 'Actions for Mobile app' }))
  expect(await screen.findByRole('button', { name: 'Revoke' })).toBeVisible()
})

it('tells system keys apart and filters by them', async () => {
  await showPage(Role.SUPER_ADMIN)
  expect(screen.getByText(/^System key, Kofi/)).toBeInTheDocument()

  pickChoice(screen.getByRole('combobox', { name: 'Kind' }), 'System keys')
  await waitFor(() =>
    expect(recordList).toHaveBeenLastCalledWith(expect.objectContaining({ isSystemKey: true })),
  )
})
