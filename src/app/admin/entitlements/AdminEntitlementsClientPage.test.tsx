import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import { EntitlementSource, EntitlementStatus, Role } from '@orm'
import AdminEntitlementsClientPage from './AdminEntitlementsClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const revoke = vi.fn<(input: unknown) => unknown>()
const restore = vi.fn<(input: unknown) => unknown>()

function entitlement(
  id: string,
  name: string,
  status: EntitlementStatus,
  referenceId: string | null = null,
) {
  return {
    id,
    status,
    source: EntitlementSource.MANUAL,
    referenceId,
    notes: null,
    grantedAt: new Date('2026-12-01T10:00:00Z'),
    revokedAt: null,
    user: { id: `${id}-user`, name, email: `${name}@example.org` },
  }
}

async function chooseAction(name: string, action: string) {
  await userEvent.click(await screen.findByRole('button', { name: new RegExp(name) }))
  await userEvent.click(await screen.findByRole('button', { name: action }))
}

function show() {
  window.history.replaceState(null, '', '/admin/entitlements')
  render(
    <ConfirmDialogProvider>
      <AdminEntitlementsClientPage />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'users.me': () => ({ id: 'viewer', role: Role.ADMIN, permissions: [] }),
        'adminEntitlements.stats': () => ({ total: 2, active: 1, revoked: 1, sourceCounts: {} }),
        'adminEntitlements.list': () => ({
          items: [
            entitlement('one', 'kofi', EntitlementStatus.ACTIVE, 'GPA.1234'),
            entitlement('two', 'tarn', EntitlementStatus.REVOKED),
          ],
          pagination: { total: 2, pages: 1, page: 1, limit: 20 },
        }),
        'adminEntitlements.revoke': revoke,
        'adminEntitlements.restore': restore,
      }),
    },
  )
}

beforeEach(() => {
  revoke.mockReset().mockReturnValue({})
  restore.mockReset().mockReturnValue({})
})

describe('admin entitlements', () => {
  it('asks before it takes an entitlement away', async () => {
    show()
    await chooseAction('^Actions for .*kofi', 'Revoke')

    const question = await screen.findByRole('alertdialog', {
      name: 'Revoke the entitlement of kofi?',
    })
    expect(question).toHaveTextContent('An admin can then give its reference to another account.')
    expect(revoke).not.toHaveBeenCalled()
    await userEvent.click(within(question).getByRole('button', { name: 'Revoke entitlement' }))
    await waitFor(() => expect(revoke).toHaveBeenCalledExactlyOnceWith({ entitlementId: 'one' }))
  })

  it('restores an entitlement right away', async () => {
    show()
    await chooseAction('^Actions for .*tarn', 'Restore')

    await waitFor(() => expect(restore).toHaveBeenCalledExactlyOnceWith({ entitlementId: 'two' }))
  })
})
