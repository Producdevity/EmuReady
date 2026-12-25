import { render, screen } from '@testing-library/react'
import { Flag } from 'lucide-react'
import { describe, it, expect } from 'vitest'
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
    expect(screen.getByRole('button')).toBeDisabled()
  })

  it('styles the whole link and keeps the icon inside it with asChild', () => {
    render(
      <Button asChild variant="primary" icon={Flag}>
        <a href="https://example.com">Games</a>
      </Button>,
    )

    const link = screen.getByRole('link', { name: 'Games' })
    expect(link).toHaveClass('bg-fill-face')
    expect(link.querySelector('svg')).toBeInTheDocument()
    expect(link).not.toHaveAttribute('type')
  })
})
