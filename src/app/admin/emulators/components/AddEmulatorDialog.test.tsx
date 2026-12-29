import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { AddEmulatorDialog } from './AddEmulatorDialog'

const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const create = vi.fn<(input: unknown) => unknown>()
const onClose = vi.fn()

beforeEach(() => {
  vi.resetAllMocks()
  create.mockReturnValue({ id: 'emulator-1' })
})

function mount() {
  render(<AddEmulatorDialog onClose={onClose} />, {
    wrapper: createApiWrapper({ 'emulators.create': create }),
  })
}

function submit(name: string) {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } })
  fireEvent.click(screen.getByRole('button', { name: 'Add emulator' }))
}

it('adds an emulator and opens its page', async () => {
  mount()
  submit(' Eden ')

  await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/emulators/emulator-1'))
  expect(create).toHaveBeenCalledExactlyOnceWith({ name: 'Eden' })
  expect(onClose).toHaveBeenCalledOnce()
})

it('shows why adding failed and allows another try', async () => {
  create.mockImplementationOnce(() => {
    throw new Error('Eden already exists')
  })
  mount()
  submit('Eden')

  expect(await screen.findByRole('alert')).toHaveTextContent('Eden already exists')
  expect(push).not.toHaveBeenCalled()

  submit('Eden Nightly')
  await waitFor(() => expect(push).toHaveBeenCalledOnce())
})

it('cannot be closed or changed while saving', async () => {
  const saving = Promise.withResolvers<unknown>()
  create.mockReturnValue(saving.promise)
  mount()
  submit('Eden')

  await waitFor(() => expect(screen.getByLabelText('Name')).toBeDisabled())
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onClose).not.toHaveBeenCalled()

  await act(async () => saving.resolve({ id: 'emulator-1' }))
  await waitFor(() => expect(push).toHaveBeenCalledOnce())
})
