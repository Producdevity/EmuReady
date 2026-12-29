import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { ReportComparison } from './ReportComparison'
import { useOwnDevice } from './useOwnDevice'

const myDevices = vi.hoisted(() => ({ devices: [] as { id: string; name: string }[] }))
vi.mock('@/hooks/useMyDevices', () => ({ useMyDevices: () => myDevices }))

const device = { id: 'odin', soc: { id: 'sd8g2' } }
const chips: Record<string, string> = { pocket: 'sd865', thor: 'sd8g2' }

const readDevices = vi.fn((input: unknown) => {
  const { ids } = input as { ids: string[] }
  return ids.toSorted().map((id) => ({ id, soc: { id: chips[id] } }))
})

function Comparison() {
  const own = useOwnDevice(device)
  return (
    <>
      <p>Match: {own.match ?? 'none'}</p>
      <ReportComparison gameId="game" deviceId={device.id} own={own} />
    </>
  )
}

function show() {
  render(<Comparison />, {
    wrapper: createApiWrapper({
      'devices.getByIds': readDevices,
      'reportRatings.counts': (input) => {
        const { deviceId } = input as { deviceId: string }
        return [
          {
            rank: 1,
            label: 'Perfect',
            count: deviceId === 'odin' ? 3 : 0,
            newestAt: new Date(2024, 0, 11),
          },
          { rank: 2, label: 'Great', count: deviceId === 'odin' ? 2 : 0, newestAt: null },
        ]
      },
    }),
  })
}

beforeEach(() => {
  myDevices.devices = []
  readDevices.mockClear()
})

it('shows the reports on the device of the report', async () => {
  show()

  const link = await screen.findByRole('link', { name: /Perfect on this device/ })
  expect(link).toHaveTextContent('3 of 5 reports, newest Jan 2024')
  expect(link).toHaveAttribute('href', '/games/game?deviceIds=odin')
  expect(screen.getAllByRole('link')).toHaveLength(1)
})

it('needs one row when the report is about my device', async () => {
  myDevices.devices = [
    { id: 'thor', name: 'AYN Thor' },
    { id: 'odin', name: 'AYN Odin 2' },
  ]
  show()

  expect(await screen.findByRole('link')).toHaveTextContent('Perfect on my device')
  expect(screen.getByText('Match: device')).toBeInTheDocument()
})

it('compares with my device that has the same chip', async () => {
  myDevices.devices = [
    { id: 'pocket', name: 'Retroid Pocket 5' },
    { id: 'thor', name: 'AYN Thor' },
  ]
  show()

  const link = await screen.findByRole('link', { name: /On my AYN Thor/ })
  expect(link).toHaveTextContent('No reports')
  expect(screen.getByText('Match: chip')).toBeInTheDocument()
  expect(readDevices).toHaveBeenCalledOnce()
})
