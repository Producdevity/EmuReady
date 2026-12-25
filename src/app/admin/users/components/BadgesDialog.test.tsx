import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import toast from '@/lib/toast'
import { createAdminUser, onePage, TEST_USER_ID } from '@/test/admin-users'
import { createApiWrapper } from '@/test/api'
import { BadgesDialog } from './BadgesDialog'

vi.mock('@/lib/toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }))

const BADGE = { id: 'badge', name: 'Beta tester', description: null, color: '#3B82F6', icon: null }
const HELD = { id: 'held', assignedAt: new Date('2026-05-01'), color: 'teal', badge: BADGE }
const held = vi.fn<(input: unknown) => unknown>()
const assign = vi.fn<(input: unknown) => unknown>()
const remove = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  vi.clearAllMocks()
  held.mockResolvedValue([HELD])
  assign.mockResolvedValue({ id: 'new' })
  remove.mockResolvedValue({ success: true })
  render(<BadgesDialog user={createAdminUser()} onClose={vi.fn()} />, {
    wrapper: createApiWrapper({
      'badges.getUserBadges': held,
      'badges.get': () => ({
        badges: [{ ...BADGE, id: 'translator', name: 'Translator' }],
        pagination: { ...onePage(1), hasNextPage: false },
      }),
      'badges.assignToUser': assign,
      'badges.removeFromUser': remove,
    }),
  })
})

async function chooseTranslator() {
  await userEvent.click(screen.getByRole('combobox', { name: 'Badge' }))
  await userEvent.click(await screen.findByRole('option', { name: /Translator/ }))
}

it('gives a badge and keeps the dialog open for the next one', async () => {
  await screen.findByText('Beta tester')
  expect(screen.getByRole('button', { name: 'Give badge' })).toBeDisabled()
  await chooseTranslator()
  await userEvent.click(screen.getByRole('button', { name: 'Give badge' }))

  await waitFor(() =>
    expect(assign).toHaveBeenCalledWith({
      userId: TEST_USER_ID,
      badgeId: 'translator',
      color: 'blue',
    }),
  )
  await waitFor(() => expect(screen.getByRole('button', { name: 'Give badge' })).toBeDisabled())
})

it('keeps the choice when giving the badge fails', async () => {
  assign.mockRejectedValue(new Error('Badge is already assigned'))
  await screen.findByText('Beta tester')
  await chooseTranslator()
  await userEvent.click(screen.getByRole('button', { name: 'Give badge' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Badge is already assigned')
  expect(screen.getByRole('button', { name: 'Give badge' })).toBeEnabled()
  expect(toast.success).not.toHaveBeenCalled()
})

it('removes a badge', async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Remove Beta tester' }))

  await waitFor(() =>
    expect(remove).toHaveBeenCalledWith({ userId: TEST_USER_ID, userBadgeId: 'held' }),
  )
})
