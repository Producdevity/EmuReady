import { render, screen, fireEvent } from '@testing-library/react'
import { createRef } from 'react'
import { describe, it, expect, vi } from 'vitest'
import { Input } from './Input'
import { TextArea } from './TextArea'

describe('Input', () => {
  it('renders input element by default', () => {
    render(<Input placeholder="Test placeholder" />)
    const inputElement: HTMLInputElement = screen.getByPlaceholderText('Test placeholder')
    expect(inputElement).toBeInTheDocument()
    expect(inputElement.type).toBe('text')
  })

  it('handles value changes', () => {
    const handleChange = vi.fn()
    render(<Input value="initial" onChange={handleChange} />)

    const inputElement = screen.getByDisplayValue('initial')
    fireEvent.change(inputElement, { target: { value: 'updated' } })

    expect(handleChange).toHaveBeenCalledTimes(1)
  })

  it('renders left icon when provided', () => {
    const leftIcon = <span data-testid="left-icon">left</span>
    render(<Input leftIcon={leftIcon} placeholder="Search" />)

    expect(screen.getByTestId('left-icon')).toBeInTheDocument()
    const inputElement = screen.getByPlaceholderText('Search')
    expect(inputElement).toHaveClass('pl-10')
  })

  it('renders right icon when provided', () => {
    const rightIcon = <span data-testid="right-icon">right</span>
    render(<Input rightIcon={rightIcon} placeholder="Clear" />)

    expect(screen.getByTestId('right-icon')).toBeInTheDocument()
    const inputElement = screen.getByPlaceholderText('Clear')
    expect(inputElement).toHaveClass('pr-10')
  })

  it('applies custom className to the container', () => {
    render(<Input className="custom-class" placeholder="Test" />)

    const container = screen.getByPlaceholderText('Test').parentElement
    expect(container).toHaveClass('custom-class')
  })

  it('forwards ref to the input element', () => {
    const ref = createRef<HTMLInputElement>()
    render(<Input ref={ref} placeholder="Test ref" />)

    expect(ref.current).not.toBeNull()
    expect(ref.current).toBe(screen.getByPlaceholderText('Test ref'))
  })
})

describe('TextArea', () => {
  it('passes its props to the text area', () => {
    const ref = createRef<HTMLTextAreaElement>()
    render(<TextArea ref={ref} aria-label="Notes" rows={4} maxLength={100} />)

    const textArea = screen.getByRole('textbox', { name: 'Notes' })
    expect(ref.current).toBe(textArea)
    expect(textArea).toHaveAttribute('rows', '4')
    expect(textArea).toHaveAttribute('maxlength', '100')
  })
})
