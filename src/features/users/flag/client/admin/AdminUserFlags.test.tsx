import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TRPCClientError } from '@trpc/client'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { pickChoice } from '@/test/choices'
import { ReportStatus, UserFlagReason } from '@orm'
import { AdminUserFlags } from './AdminUserFlags'

const flag = {
  id: 'flag',
  user: { id: 'target', name: 'Ada' },
  reportedBy: { id: 'reporter', name: 'Sam' },
  reason: UserFlagReason.HARASSMENT,
  description: 'Unwanted messages',
  createdAt: new Date(),
  reviewedAt: new Date(),
  reviewedBy: { id: 'mod', name: 'Alex' },
  reviewNotes: 'Checking messages',
  status: ReportStatus.UNDER_REVIEW,
}

function mount(canManage: boolean, status: ReportStatus = ReportStatus.UNDER_REVIEW) {
  const get = vi.fn().mockReturnValue({ flags: [{ ...flag, status }], pagination: { pages: 1 } })
  const update = vi.fn().mockReturnValue({ id: flag.id, status: ReportStatus.DISMISSED })
  render(
    <AdminUserFlags query={{ page: 1, limit: 20 }} canManage={canManage} onPageChange={vi.fn()} />,
    {
      wrapper: createApiWrapper({ 'userFlags.get': get, 'userFlags.updateStatus': update }),
    },
  )
  return { get, update, user: userEvent.setup() }
}

it('links both profiles and shows the reason, description and notes to a viewer', async () => {
  mount(false)
  expect(await screen.findByRole('link', { name: 'Ada' })).toHaveAttribute('href', '/users/target')
  expect(screen.getByRole('link', { name: 'Sam' })).toHaveAttribute('href', '/users/reporter')
  expect(screen.getByText('Harassment')).toBeVisible()
  expect(screen.getByText('Unwanted messages')).toBeVisible()
  expect(screen.getByText('Under review')).toBeVisible()
  expect(screen.getByText(/Checking messages/)).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Review flag' })).not.toBeInTheDocument()
})

it('submits a decision and refreshes the queue', async () => {
  const { user, get, update } = mount(true)
  await user.click(await screen.findByRole('button', { name: 'Review flag' }))
  pickChoice(screen.getByRole('combobox', { name: 'New status' }), 'Dismissed')
  const notes = screen.getByRole('textbox', { name: 'Review notes' })
  expect(notes).toHaveValue(flag.reviewNotes)
  await user.clear(notes)
  await user.type(notes, '  No violation  ')
  await user.click(screen.getByRole('button', { name: 'Save review' }))
  await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
  expect(update).toHaveBeenCalledExactlyOnceWith({
    id: flag.id,
    status: ReportStatus.DISMISSED,
    reviewNotes: 'No violation',
  })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('does not offer to reopen closed flags', async () => {
  mount(true, ReportStatus.RESOLVED)
  expect(await screen.findByText('Resolved')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Review flag' })).not.toBeInTheDocument()
})

it('tells screen readers that the flags are loading', async () => {
  mount(false)
  expect(screen.getByText('Loading user flags')).toHaveRole('status')
  expect(await screen.findByRole('link', { name: 'Ada' })).toBeVisible()
  expect(screen.queryByText('Loading user flags')).not.toBeInTheDocument()
})

it('shows why the server refused', async () => {
  const message = 'You need the following permissions: view_user_bans'
  const refusal = { error: { code: -32003, message, data: { code: 'FORBIDDEN' } } }
  render(
    <AdminUserFlags query={{ page: 1, limit: 20 }} canManage={false} onPageChange={vi.fn()} />,
    {
      wrapper: createApiWrapper({
        'userFlags.get': () => {
          throw TRPCClientError.from(refusal)
        },
      }),
    },
  )
  expect(await screen.findByRole('alert')).toHaveTextContent(message)
})
