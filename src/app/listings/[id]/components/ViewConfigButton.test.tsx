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

it.each([
  { reportType: 'handheld', procedure: 'listings.getListingConfig' },
  { reportType: 'pc', procedure: 'pcListings.getConfig' },
] as const)('loads the $reportType config again for every opening', async (kind) => {
  loadConfig.mockReturnValueOnce(configNamed('first.ini'))
  loadConfig.mockReturnValueOnce(configNamed('second.ini'))
  render(
    <ViewConfigButton reportType={kind.reportType} reportId="report-1" emulatorId="emulator-1" />,
    {
      wrapper: createApiWrapper({
        'users.me': () => ({ id: 'admin-1', role: Role.ADMIN }),
        [kind.procedure]: loadConfig,
      }),
    },
  )

  fireEvent.click(await screen.findByRole('button', { name: 'Emulator Config' }))
  expect(await screen.findByRole('dialog', { name: 'Eden Configuration' })).toHaveTextContent(
    'first.ini',
  )

  fireEvent.click(screen.getByRole('button', { name: 'Close modal' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  fireEvent.click(screen.getByRole('button', { name: 'Emulator Config' }))
  expect(await screen.findByRole('dialog')).toHaveTextContent('second.ini')
  expect(loadConfig).toHaveBeenCalledTimes(2)
  expect(loadConfig).toHaveBeenCalledWith({ id: 'report-1' })
})
