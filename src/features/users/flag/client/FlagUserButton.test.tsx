import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { pickChoice } from '@/test/choices'
import { UserFlagReason } from '@orm'
import { FlagUserButton } from './FlagUserButton'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn() } }))

const userId = '00000000-0000-4000-8000-000000000001'

async function openDialog() {
  const flag = vi.fn().mockReturnValue({ id: 'flag' })
  render(<FlagUserButton userId={userId} userName="Ada" />, {
    wrapper: createApiWrapper({ 'userFlags.create': flag }),
  })
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Flag user' }))
  return {
    user,
    flag,
    reason: screen.getByRole('combobox', { name: 'Reason' }),
    details: screen.getByRole('textbox', { name: /Additional details/ }),
    submit: screen.getByRole('button', { name: 'Submit flag' }),
  }
}

it('submits one of the five reasons and trimmed details, then closes', async () => {
  const { user, flag, reason, details, submit } = await openDialog()
  fireEvent.click(reason)
  expect(screen.getAllByRole('option')).toHaveLength(5)
  expect(details).toHaveAttribute('maxlength', '1000')
  fireEvent.click(screen.getByRole('option', { name: 'Inappropriate profile' }))
  await user.type(details, '  Profile text  ')
  await user.click(submit)
  await waitFor(() => expect(submit).not.toBeInTheDocument())
  expect(flag).toHaveBeenCalledExactlyOnceWith({
    userId,
    reason: UserFlagReason.INAPPROPRIATE_PROFILE,
    description: 'Profile text',
  })
})

it('requires nonblank details for Other', async () => {
  const { user, flag, reason, details, submit } = await openDialog()
  pickChoice(reason, 'Other')
  expect(details).toBeRequired()
  await user.type(details, '   ')
  await user.click(submit)
  expect(screen.getByRole('alert')).toHaveTextContent('Describe the problem')
  expect(flag).not.toHaveBeenCalled()
})

it('preserves details when the server rejects the flag', async () => {
  const { user, flag, details, submit } = await openDialog()
  flag.mockRejectedValue(new Error('You already have an open flag for this user.'))
  await user.type(details, 'Repeated messages')
  await user.click(submit)
  expect(await screen.findByRole('alert')).toHaveTextContent('already have an open flag')
  expect(details).toHaveValue('Repeated messages')
})
