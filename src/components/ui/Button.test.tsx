import { fireEvent, render, screen } from '@testing-library/react'
import { Flag } from 'lucide-react'
import { describe, it, expect, vi } from 'vitest'
import { Button } from './Button'

describe('Button', () => {
  it('does not submit the form around it unless asked to', () => {
    const { rerender } = render(<Button>Cancel</Button>)
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button')

    rerender(<Button type="submit">Save</Button>)
    expect(screen.getByRole('button')).toHaveAttribute('type', 'submit')
  })

  it('shows loading state when isLoading is true', () => {
    render(<Button isLoading>Submit</Button>)

    expect(screen.getByText('Loading...')).toBeInTheDocument()
    expect(screen.getByRole('button')).toHaveAttribute('aria-disabled', 'true')
  })

  it.each(['isBusy', 'isLoading'])('keeps the focus and ignores presses with %s', (state) => {
    const onClick = vi.fn()
    const onSubmit = vi.fn((event) => event.preventDefault())
    const renderForm = (props: object) => (
      <form onSubmit={onSubmit}>
        <Button type="submit" onClick={onClick} {...props}>
          Save
        </Button>
      </form>
    )
    const { rerender } = render(renderForm({}))
    const button = screen.getByRole('button')
    button.focus()

    rerender(renderForm({ [state]: true }))
    fireEvent.click(button)
    expect(button).toHaveFocus()
    expect(onClick).not.toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()

    rerender(renderForm({}))
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('styles the whole link and keeps the icon inside it with asChild', () => {
    render(
      <Button asChild variant="primary" icon={Flag}>
        <a href="https://example.com">Games</a>
      </Button>,
    )

    const link = screen.getByRole('link', { name: 'Games' })
    expect(link).toHaveClass('bg-main-face')
    expect(link.querySelector('svg')).toBeInTheDocument()
    expect(link).not.toHaveAttribute('type')
  })
})
