import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { type AdminApiKey } from '@/app/admin/api-access/api-key'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import { LimitsDialog } from './LimitsDialog'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))

const KEY: AdminApiKey = {
  id: 'b7a0d1de-6f49-4d57-8f0c-3a1d5d3b2e11',
  name: 'Discord bot',
  prefix: 'abc123',
  isSystemKey: false,
  monthlyQuota: 100,
  weeklyQuota: 20,
  burstQuota: 5,
  requestCount: 0,
  lastUsedAt: null,
  expiresAt: null,
  revokedAt: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  user: { id: 'user-1', name: 'Kofi', email: 'kofi@emuready.test', role: Role.DEVELOPER },
}
const updateQuota = vi.fn<(input: unknown) => unknown>()
const onClose = vi.fn()

beforeEach(() => {
  vi.clearAllMocks()
  updateQuota.mockResolvedValue({ success: true })
})

function showDialog(changes: Partial<AdminApiKey> = {}) {
  const wrapper = createApiWrapper({ 'apiKeys.adminUpdateQuota': updateQuota })
  const dialog = (key: AdminApiKey) => <LimitsDialog apiKey={key} onClose={onClose} />
  const view = render(dialog({ ...KEY, ...changes }), { wrapper })
  return (next: Partial<AdminApiKey>) => view.rerender(dialog({ ...KEY, ...next }))
}
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save limits' }))

it('keeps an unchanged expiry at the same instant in another time zone', async () => {
  const previous = process.env.TZ
  process.env.TZ = 'America/New_York'
  try {
    const nextYear = new Date().getFullYear() + 1
    const expiresAt = new Date(`${nextYear}-01-15T15:30:00.000Z`)
    showDialog({ expiresAt })
    save()
    await waitFor(() =>
      expect(updateQuota).toHaveBeenCalledWith(
        expect.objectContaining({ expiresAt: expiresAt.toISOString() }),
      ),
    )
  } finally {
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  }
})

it('closes after saving, and stays open with the reason when saving fails', async () => {
  updateQuota.mockRejectedValueOnce(new Error('The key was revoked.'))
  showDialog()
  save()
  expect(await screen.findByText('The key was revoked.')).toBeVisible()
  expect(onClose).not.toHaveBeenCalled()

  save()
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
})

it('keeps what was typed while the list loads again', () => {
  const change = showDialog()
  fireEvent.change(screen.getByLabelText('Limit a month'), { target: { value: '333' } })
  change({ monthlyQuota: 200 })
  expect(screen.getByLabelText('Limit a month')).toHaveValue('333')
})

it('refuses a limit that is not a whole number', () => {
  showDialog()
  fireEvent.change(screen.getByLabelText('Limit a week'), { target: { value: '2.5' } })
  save()
  expect(screen.getByLabelText('Limit a week')).toBeInvalid()
  expect(updateQuota).not.toHaveBeenCalled()
})

it('changes only the expiry of a system key', async () => {
  showDialog({ isSystemKey: true, expiresAt: new Date(Date.now() + 86_400_000) })
  expect(screen.queryByLabelText('Limit a month')).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText(/Expires/), { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save expiry' }))

  await waitFor(() =>
    expect(updateQuota).toHaveBeenCalledExactlyOnceWith({ id: KEY.id, expiresAt: null }),
  )
})
