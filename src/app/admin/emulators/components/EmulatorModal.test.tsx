import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import EmulatorModal from './EmulatorModal'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const create = vi.fn<(input: unknown) => unknown>()
const update = vi.fn<(input: unknown) => unknown>()
const onClose = vi.fn()
const onSuccess = vi.fn()

beforeEach(() => {
  vi.resetAllMocks()
  create.mockReturnValue({})
  update.mockReturnValue({})
})

function mount(props: Partial<ComponentProps<typeof EmulatorModal>> = {}) {
  render(
    <EmulatorModal
      editId={null}
      emulatorName=""
      onClose={onClose}
      onSuccess={onSuccess}
      {...props}
    />,
    { wrapper: createApiWrapper({ 'emulators.create': create, 'emulators.update': update }) },
  )
}

function enterName(name: string) {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } })
}

describe('EmulatorModal', () => {
  it('creates an emulator and tells the page', async () => {
    mount()
    enterName('Eden')
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce())
    expect(create).toHaveBeenCalledExactlyOnceWith({ name: 'Eden' })
    expect(update).not.toHaveBeenCalled()
  })

  it('renames an emulator and tells the page', async () => {
    mount({ editId: 'emulator-1', emulatorName: 'Edn' })
    enterName('Eden')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce())
    expect(update).toHaveBeenCalledExactlyOnceWith({ id: 'emulator-1', name: 'Eden' })
    expect(create).not.toHaveBeenCalled()
  })

  it('shows why saving failed and allows another try', async () => {
    create.mockImplementationOnce(() => {
      throw new Error('Eden already exists')
    })
    mount()
    enterName('Eden')
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Eden already exists')
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Eden already exists')
    expect(onSuccess).not.toHaveBeenCalled()

    enterName('Eden Nightly')
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce())
  })

  it('cannot be closed or changed while saving', async () => {
    const saving = Promise.withResolvers<unknown>()
    create.mockReturnValue(saving.promise)
    mount()
    enterName('Eden')
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(screen.getByLabelText('Name')).toBeDisabled())
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('button', { name: 'Close modal' })).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()

    await act(async () => saving.resolve({}))
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce())
  })
})
