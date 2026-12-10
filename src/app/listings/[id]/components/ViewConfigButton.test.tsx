import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { Role } from '@orm'
import ViewConfigButton from './ViewConfigButton'

const loadConfig = vi.fn<(input: unknown) => unknown>()

beforeEach(() => {
  vi.resetAllMocks()
})

function configNamed(filename: string) {
  return {
    type: 'eden',
    filename,
    content: '[Renderer]',
    listing: { id: 'report-1', game: 'Bayonetta', system: 'Nintendo Switch', emulator: 'Eden' },
  }
}

it('loads the config again for every opening', async () => {
  loadConfig.mockReturnValueOnce(configNamed('first.ini'))
  loadConfig.mockReturnValueOnce(configNamed('second.ini'))
  render(<ViewConfigButton listingId="report-1" emulatorId="emulator-1" />, {
    wrapper: createApiWrapper({
      'users.me': () => ({ id: 'admin-1', role: Role.ADMIN }),
      'listings.getListingConfig': loadConfig,
    }),
  })

  fireEvent.click(await screen.findByRole('button', { name: 'Emulator Config' }))
  expect(await screen.findByRole('dialog', { name: 'Eden Configuration' })).toHaveTextContent(
    'first.ini',
  )

  fireEvent.click(screen.getByRole('button', { name: 'Close modal' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  fireEvent.click(screen.getByRole('button', { name: 'Emulator Config' }))
  expect(await screen.findByRole('dialog')).toHaveTextContent('second.ini')
  expect(loadConfig).toHaveBeenCalledTimes(2)
})
