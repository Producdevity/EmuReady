import { act, render, renderHook, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/Toaster'
import { useUndoableAction } from './useUndoableAction'

it('takes the Undo button away when the page is left, because the action is sent then', async () => {
  render(<Toaster />)
  const action = { message: 'Deleted', send: vi.fn(), sendOnLeave: vi.fn(), undo: vi.fn() }
  const { result, unmount } = renderHook(useUndoableAction)
  act(() => result.current(action))
  expect(await screen.findByRole('button', { name: 'Undo' })).toBeInTheDocument()

  unmount()

  expect(action.send).toHaveBeenCalledOnce()
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull())
  expect(action.undo).not.toHaveBeenCalled()
})
