import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { Checkbox } from './Checkbox'

it('switches from its label', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  render(<Checkbox label="Include revoked" onChange={onChange} />)
  await user.click(screen.getByText('Include revoked'))
  expect(screen.getByRole('checkbox', { name: 'Include revoked' })).toBeChecked()
  expect(onChange).toHaveBeenCalledOnce()
})
