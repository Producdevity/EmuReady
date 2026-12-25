import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { FormDialog } from './FormDialog'

it('cannot be closed while it saves', async () => {
  const onClose = vi.fn()
  const dialog = (isSaving: boolean) => (
    <FormDialog
      title="Add badge"
      submitLabel="Add badge"
      isSaving={isSaving}
      onClose={onClose}
      onSubmit={vi.fn()}
    />
  )
  const { rerender } = render(dialog(true))

  await userEvent.keyboard('{Escape}')
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  expect(onClose).not.toHaveBeenCalled()

  rerender(dialog(false))
  await userEvent.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalledOnce()
})
