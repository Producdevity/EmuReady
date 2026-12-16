import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { ConfirmDialogProvider } from '@/components/ui'
import { createApiWrapper } from '@/test/api'
import AdminListingsClientPage from './AdminListingsClientPage'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}))

const getReports = vi.fn(() => ({ listings: [], pagination: { total: 0, pages: 0 } }))

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/listings?emulatorId=emulator-1')
})

it('shows the name of an emulator filter from the address and can clear it', async () => {
  render(
    <ConfirmDialogProvider>
      <AdminListingsClientPage />
    </ConfirmDialogProvider>,
    {
      wrapper: createApiWrapper({
        'emulators.byId': () => ({ id: 'emulator-1', name: 'Eden' }),
        'listings.getAllListings': getReports,
        'listings.stats': () => null,
        'systems.get': () => [],
        'users.me': () => null,
      }),
    },
  )
  const field = screen.getByRole('combobox', { name: 'Emulator' })

  await waitFor(() => expect(field).toHaveTextContent('Eden'))
  expect(getReports).toHaveBeenLastCalledWith(
    expect.objectContaining({ emulatorFilter: 'emulator-1' }),
  )

  await userEvent.click(screen.getByRole('button', { name: 'Clear Emulator' }))

  expect(field).toHaveTextContent('All emulators')
  await waitFor(() =>
    expect(getReports).toHaveBeenLastCalledWith(expect.objectContaining({ emulatorFilter: null })),
  )
})
