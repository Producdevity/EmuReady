import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { Modal } from './Modal'

function getBackdrop() {
  const backdrop = document.querySelector('[data-slot="dialog-overlay"]')
  if (!backdrop) throw new Error('Expected an open dialog')
  return backdrop
}

/** Radix starts listening for outside clicks one task after the dialog opens. */
async function press(element: Element) {
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
  fireEvent.pointerDown(element, { button: 0, pointerType: 'mouse' })
  fireEvent.click(element, { button: 0 })
}

function Opener() {
  const [isOpen, setIsOpen] = useState(false)
  const [isNestedOpen, setIsNestedOpen] = useState(false)

  return (
    <>
      <button onClick={() => setIsOpen(true)}>Edit device</button>
      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Device">
        <button onClick={() => setIsNestedOpen(true)}>Choose image</button>
        <Modal isOpen={isNestedOpen} onClose={() => setIsNestedOpen(false)} title="Image">
          Images
        </Modal>
      </Modal>
    </>
  )
}

function open(name: string) {
  const button = screen.getByRole('button', { name })
  button.focus()
  fireEvent.click(button)
  return button
}

it('reads out its title and description, and focuses itself when it opens', async () => {
  render(
    <Modal isOpen onClose={vi.fn()} title="Device" description="Retroid Pocket 5">
      <input aria-label="Model" />
    </Modal>,
  )

  const dialog = screen.getByRole('dialog', { name: 'Device' })
  expect(dialog).toHaveAccessibleDescription('Retroid Pocket 5')
  await waitFor(() => expect(dialog).toHaveFocus())
})

it('closes from its button, with Escape and on its backdrop', async () => {
  const onClose = vi.fn()
  render(
    <Modal isOpen onClose={onClose} title="Device">
      Content
    </Modal>,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))
  expect(onClose).toHaveBeenCalledTimes(1)
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
  expect(onClose).toHaveBeenCalledTimes(2)
  await press(getBackdrop())
  expect(onClose).toHaveBeenCalledTimes(3)
})

it('stays open while a message on top of it is dismissed', async () => {
  const onClose = vi.fn()
  render(
    <>
      <button>Dismiss message</button>
      <Modal isOpen onClose={onClose} title="Device">
        Content
      </Modal>
    </>,
  )

  await press(screen.getByText('Dismiss message'))
  expect(onClose).not.toHaveBeenCalled()
})

it('cannot be closed while it is busy', async () => {
  const onClose = vi.fn()
  render(
    <Modal isOpen onClose={onClose} title="Device" isBusy>
      Content
    </Modal>,
  )

  expect(screen.queryByRole('button', { name: 'Close dialog' })).not.toBeInTheDocument()
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
  await press(getBackdrop())
  expect(onClose).not.toHaveBeenCalled()
})

it('can ignore Escape and the backdrop to protect typed input', async () => {
  const onClose = vi.fn()
  render(
    <Modal
      isOpen
      onClose={onClose}
      title="Device"
      closeOnEscape={false}
      closeOnBackdropClick={false}
    >
      Content
    </Modal>,
  )

  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
  await press(getBackdrop())
  expect(onClose).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('closes nested modals one at a time and gives the focus back each time', async () => {
  render(<Opener />)
  const editButton = open('Edit device')
  const imageButton = open('Choose image')

  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
  await waitFor(() => expect(imageButton).toHaveFocus())
  expect(screen.queryByText('Images')).not.toBeInTheDocument()
  expect(screen.getByRole('dialog', { name: 'Device' })).toBeInTheDocument()

  fireEvent.keyDown(imageButton, { key: 'Escape' })
  await waitFor(() => expect(editButton).toHaveFocus())
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
