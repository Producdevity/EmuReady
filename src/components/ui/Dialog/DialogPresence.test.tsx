import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { Modal } from '@/components/ui/modals/Modal'
import { DialogPresence } from './DialogPresence'

function NoteDialog(props: { onClose: () => void }) {
  const [note, setNote] = useState('')

  return (
    <Modal isOpen onClose={props.onClose} title="Note">
      <input aria-label="Text" value={note} onChange={(event) => setNote(event.target.value)} />
    </Modal>
  )
}

function Page() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open
      </button>
      <DialogPresence>{isOpen && <NoteDialog onClose={() => setIsOpen(false)} />}</DialogPresence>
    </>
  )
}

afterEach(() => vi.restoreAllMocks())

it('removes the dialog after closing and starts the next one empty', async () => {
  render(<Page />)
  fireEvent.click(screen.getByRole('button', { name: 'Open' }))
  fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'draft' } })
  fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  fireEvent.click(screen.getByRole('button', { name: 'Open' }))
  expect(screen.getByLabelText('Text')).toHaveValue('')
})

it('keeps the dialog in the document while it moves out', async () => {
  const getStyle = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = getStyle(element, pseudo)
    Object.defineProperty(style, 'animationName', {
      get: () => element.getAttribute('data-state') ?? 'none',
    })
    return style
  })
  render(<Page />)
  fireEvent.click(screen.getByRole('button', { name: 'Open' }))
  fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))

  expect(screen.getByRole('dialog', { hidden: true })).toHaveAttribute('data-state', 'closed')
})
