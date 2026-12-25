import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { AdminErrorState } from './AdminErrorState'

it('says in plain words that the server did not answer, and tries again', async () => {
  const user = userEvent.setup()
  const onRetry = vi.fn()
  render(<AdminErrorState error={new SyntaxError('Unexpected token')} onRetry={onRetry} />)

  expect(screen.getByRole('alert')).toHaveTextContent('The server did not respond.')
  await user.click(screen.getByRole('button', { name: 'Try again' }))

  expect(onRetry).toHaveBeenCalledOnce()
})
