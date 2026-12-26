import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { LockableFieldset } from './LockableFieldset'

function Form(props: { isLocked: boolean }) {
  return (
    <>
      <LockableFieldset isLocked={props.isLocked}>
        <input aria-label="Name" />
      </LockableFieldset>
      <button type="button">Elsewhere</button>
    </>
  )
}

const field = () => screen.getByRole('textbox', { name: 'Name' })

function open() {
  const { rerender } = render(<Form isLocked={false} />)
  return {
    lock: () => {
      rerender(<Form isLocked />)
      // A browser does this by itself. JSDOM keeps the focus on a locked field.
      if (document.activeElement === field()) field().blur()
    },
    unlock: () => rerender(<Form isLocked={false} />),
  }
}

beforeEach(() => document.body.focus())
afterEach(cleanup)

it('gives the focus back to the field that had it', () => {
  const form = open()
  field().focus()
  form.lock()
  expect(field()).toBeDisabled()
  expect(document.body).toHaveFocus()

  form.unlock()
  expect(field()).toHaveFocus()
})

it('leaves the focus where the user moved it meanwhile', () => {
  const form = open()
  field().focus()
  form.lock()
  screen.getByText('Elsewhere').focus()
  form.unlock()
  expect(screen.getByText('Elsewhere')).toHaveFocus()
})

it('takes no focus when no field had it', () => {
  const form = open()
  field().focus()
  fireEvent.blur(field())
  field().blur()
  form.lock()
  form.unlock()
  expect(document.body).toHaveFocus()
})
