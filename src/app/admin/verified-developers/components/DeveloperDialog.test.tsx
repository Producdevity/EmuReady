import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { DeveloperDialog } from '@/app/admin/verified-developers/components/DeveloperDialog'
import { createApiWrapper } from '@/test/api'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

it('saves emptied verified developer notes as empty', async () => {
  const update = vi.fn<(input: unknown) => unknown>(() => ({}))
  render(
    <DeveloperDialog
      onClose={vi.fn()}
      developer={{
        id: 'developer-1',
        notes: 'Confirmed on Discord',
        emulator: { id: 'emulator-1', name: 'Azahar', logo: null },
        user: { id: 'user-1', name: 'Sam', email: 'sam@example.com', profileImage: null },
      }}
    />,
    { wrapper: createApiWrapper({ 'verifiedDevelopers.updateVerifiedDeveloper': update }) },
  )
  fireEvent.change(screen.getByLabelText(/^note/i), { target: { value: '' } })
  fireEvent.submit(screen.getByLabelText(/^note/i))

  await waitFor(() =>
    expect(update).toHaveBeenCalledExactlyOnceWith({
      id: 'developer-1',
      emulatorId: 'emulator-1',
      notes: null,
    }),
  )
})
