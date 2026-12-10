import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useFormKeyDown } from './useFormKeyDown'

function Form() {
  const { handleKeyDown } = useFormKeyDown()
  return (
    <form onKeyDown={handleKeyDown}>
      <input aria-label="Title" />
      <select aria-label="Performance" />
      <textarea aria-label="Notes" />
      <button type="submit">Send</button>
    </form>
  )
}

function pressEnter(name: string) {
  const element = screen.getByLabelText(name, { exact: true })
  const event = createEvent.keyDown(element, { key: 'Enter' })
  fireEvent(element, event)
  return event
}

describe('useFormKeyDown', () => {
  it.each(['Title', 'Performance'])('does not send the form from %s', (name) => {
    render(<Form />)
    expect(pressEnter(name).defaultPrevented).toBe(true)
  })

  it('keeps Enter for new lines', () => {
    render(<Form />)
    expect(pressEnter('Notes').defaultPrevented).toBe(false)
  })
})
