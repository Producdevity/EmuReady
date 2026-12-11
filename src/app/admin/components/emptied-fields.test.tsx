import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import PerformanceScaleModal from '../performance/components/PerformanceScaleModal'
import SocModal from '../socs/components/SocModal'

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

it('saves emptied SoC details as empty', async () => {
  const update = vi.fn<(input: unknown) => unknown>(() => ({}))
  render(
    <SocModal
      isOpen
      onClose={vi.fn()}
      onSuccess={vi.fn()}
      editId="soc-1"
      socData={{
        id: 'soc-1',
        name: 'Snapdragon 8 Elite',
        manufacturer: 'Qualcomm',
        architecture: 'ARM64',
        processNode: '3nm',
        cpuCores: 8,
        gpuModel: 'Adreno 830',
        createdAt: new Date('2026-12-01'),
        _count: { devices: 1 },
      }}
    />,
    { wrapper: createApiWrapper({ 'socs.update': update }) },
  )
  for (const label of [/architecture/i, /process node/i, /cpu cores/i, /gpu model/i]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value: '' } })
  }
  fireEvent.submit(screen.getByLabelText(/gpu model/i))

  await waitFor(() =>
    expect(update).toHaveBeenCalledExactlyOnceWith({
      id: 'soc-1',
      name: 'Snapdragon 8 Elite',
      manufacturer: 'Qualcomm',
      architecture: null,
      processNode: null,
      cpuCores: null,
      gpuModel: null,
    }),
  )
})

it('saves an emptied performance scale description as empty', async () => {
  const update = vi.fn<(input: unknown) => unknown>(() => ({}))
  render(
    <PerformanceScaleModal
      isOpen
      onClose={vi.fn()}
      onSuccess={vi.fn()}
      editId={1}
      scale={{ id: 1, label: 'Perfect', rank: 1, description: 'Runs at full speed' }}
    />,
    { wrapper: createApiWrapper({ 'performanceScales.update': update }) },
  )
  fireEvent.change(screen.getByLabelText(/description/i), { target: { value: '' } })
  fireEvent.submit(screen.getByLabelText(/description/i))

  await waitFor(() =>
    expect(update).toHaveBeenCalledExactlyOnceWith({
      id: 1,
      label: 'Perfect',
      rank: 1,
      description: null,
    }),
  )
})
