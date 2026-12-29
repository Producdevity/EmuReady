import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { preventFieldEnterSubmit } from './preventFieldEnterSubmit'

function Form() {
  return (
    <form ref={preventFieldEnterSubmit}>
      <input aria-label="Title" />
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

describe('preventFieldEnterSubmit', () => {
  it('does not send the form from a field', () => {
    render(<Form />)
    expect(pressEnter('Title').defaultPrevented).toBe(true)
  })

  it('keeps Enter for new lines', () => {
    render(<Form />)
    expect(pressEnter('Notes').defaultPrevented).toBe(false)
  })
})
