import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { AdminErrorState } from './AdminErrorState'

it('says what failed and tries again', async () => {
  const user = userEvent.setup()
  const onRetry = vi.fn()
  render(<AdminErrorState message="The server did not answer." onRetry={onRetry} />)

  expect(screen.getByRole('alert')).toHaveTextContent('The server did not answer.')
  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(onRetry).toHaveBeenCalledOnce()
})
