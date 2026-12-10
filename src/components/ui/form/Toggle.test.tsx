import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Toggle } from './Toggle'

describe('Toggle', () => {
  it.each(['{Enter}', ' '])('switches with the key "%s"', async (key) => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Toggle label="Active" checked={false} onChange={onChange} />)
    await user.tab()
    expect(screen.getByRole('switch', { name: 'Active' })).toHaveFocus()
    await user.keyboard(key)
    expect(onChange).toHaveBeenCalledExactlyOnceWith(true)
  })

  it('switches from its label', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Toggle label="Active" checked onChange={onChange} />)
    await user.click(screen.getByText('Active'))
    expect(onChange).toHaveBeenCalledExactlyOnceWith(false)
  })

  it('does nothing while disabled', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Toggle aria-label="Active" checked={false} disabled onChange={onChange} />)
    await user.click(screen.getByRole('switch', { name: 'Active' }))
    expect(onChange).not.toHaveBeenCalled()
  })
})
