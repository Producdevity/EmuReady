import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper, createTestQueryClient } from '@/test/api'
import { EmulatorConfigDialog } from './EmulatorConfigDialog'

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

const kinds = [
  { reportType: 'handheld', procedure: 'listings.getConfig' },
  { reportType: 'pc', procedure: 'pcListings.getConfig' },
] as const

it.each(kinds)('loads the $reportType config again for every opening', async (kind) => {
  loadConfig.mockReturnValueOnce(configNamed('first.ini'))
  loadConfig.mockReturnValueOnce(configNamed('second.ini'))
  const queryClient = createTestQueryClient()
  const open = () =>
    render(
      <EmulatorConfigDialog
        reportType={kind.reportType}
        reportId="report-1"
        onClose={() => undefined}
      />,
      { wrapper: createApiWrapper({ [kind.procedure]: loadConfig }, queryClient) },
    )

  const first = open()
  expect(await screen.findByText('first.ini')).toBeInTheDocument()
  expect(screen.getByRole('dialog', { name: 'Eden Configuration' })).toBeInTheDocument()
  first.unmount()

  open()
  expect(await screen.findByText('second.ini')).toBeInTheDocument()
  expect(loadConfig).toHaveBeenCalledTimes(2)
  expect(loadConfig).toHaveBeenCalledWith({ id: 'report-1' })
})

it('says so when the config could not be generated', async () => {
  loadConfig.mockImplementation(() => {
    throw new Error('No settings')
  })
  render(<EmulatorConfigDialog reportType="pc" reportId="report-1" onClose={() => undefined} />, {
    wrapper: createApiWrapper({ 'pcListings.getConfig': loadConfig }),
  })

  expect(await screen.findByRole('alert')).toHaveTextContent('No settings')
})
