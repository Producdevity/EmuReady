import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import EditVerifiedDeveloperModal from '@/app/admin/verified-developers/components/EditVerifiedDeveloperModal'
import { createApiWrapper } from '@/test/api'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

it('saves emptied verified developer notes as empty', async () => {
  const update = vi.fn<(input: unknown) => unknown>(() => ({}))
  render(
    <EditVerifiedDeveloperModal
      isOpen
      onClose={vi.fn()}
      onSuccess={vi.fn()}
      verifiedDeveloper={{
        id: 'developer-1',
        emulatorId: 'emulator-1',
        notes: 'Confirmed on Discord',
        emulator: { id: 'emulator-1', name: 'Azahar' },
        user: { name: 'Sam', email: 'sam@example.com' },
      }}
    />,
    { wrapper: createApiWrapper({ 'verifiedDevelopers.updateVerifiedDeveloper': update }) },
  )
  fireEvent.change(screen.getByLabelText(/notes/i), { target: { value: '' } })
  fireEvent.submit(screen.getByLabelText(/notes/i))

  await waitFor(() =>
    expect(update).toHaveBeenCalledExactlyOnceWith({
      id: 'developer-1',
      emulatorId: 'emulator-1',
      notes: null,
    }),
  )
})
