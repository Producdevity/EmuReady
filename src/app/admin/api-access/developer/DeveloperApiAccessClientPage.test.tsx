import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import DeveloperApiAccessClientPage from './DeveloperApiAccessClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const revoke = vi.fn<(input: unknown) => unknown>()

function show(role: Role) {
  window.history.replaceState(null, '', '/admin/api-access/developer')
  render(
    <ConfirmDialogProvider>
      <DeveloperApiAccessClientPage />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'users.me': () => ({ id: 'viewer', name: 'Kofi', role, permissions: [] }),
        'apiKeys.myStats': () => ({ total: 1, active: 1, recentRequests: 1 }),
        'apiKeys.listMine': () => ({
          keys: [
            {
              id: 'key-1',
              name: 'Discord bot',
              prefix: 'abc',
              isSystemKey: false,
              monthlyQuota: 100,
              weeklyQuota: 20,
              burstQuota: 5,
              requestCount: 12,
              lastUsedAt: null,
              expiresAt: null,
              revokedAt: null,
              createdAt: new Date('2026-01-01T00:00:00Z'),
              updatedAt: new Date('2026-01-01T00:00:00Z'),
            },
          ],
          pagination: { page: 1, limit: 10, total: 1, pages: 1 },
        }),
        'apiKeys.usage': () => [],
        'apiKeys.revoke': revoke,
      }),
    },
  )
}

beforeEach(() => {
  revoke.mockReset().mockReturnValue({})
})

describe('the API keys of a developer', () => {
  it('shows a developer their keys, and that an admin adds new ones', async () => {
    show(Role.DEVELOPER)

    expect(await screen.findByRole('heading', { name: 'Discord bot' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'API access' })).toBeInTheDocument()
    expect(screen.getByText('Ask an admin for a new key.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add key' })).not.toBeInTheDocument()
  })

  it('lets an admin add a key', async () => {
    show(Role.ADMIN)

    expect(await screen.findByRole('heading', { name: 'Your API keys' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add key' })).toBeInTheDocument()
  })

  it('asks before it revokes a key', async () => {
    show(Role.DEVELOPER)
    await userEvent.click(await screen.findByRole('button', { name: /^Revoke/ }))

    const question = await screen.findByRole('alertdialog', {
      name: 'Revoke the key Discord bot?',
    })
    expect(revoke).not.toHaveBeenCalled()
    await userEvent.click(within(question).getByRole('button', { name: 'Revoke key' }))
    await waitFor(() => expect(revoke).toHaveBeenCalledExactlyOnceWith({ id: 'key-1' }))
  })
})
