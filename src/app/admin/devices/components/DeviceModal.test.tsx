import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LOOKUP_PAGINATION } from '@/data/constants'
import { createApiWrapper } from '@/test/api'
import { type RouterOutput } from '@/types/trpc'
import DeviceModal from './DeviceModal'

const device = {
  id: 'device-1',
  brandId: 'brand-1',
  modelName: 'Handheld',
  socId: 'selected-soc',
  brand: { id: 'brand-1', name: 'Brand', createdAt: new Date('2026-01-01') },
  soc: {
    id: 'selected-soc',
    name: 'Selected',
    manufacturer: 'Vendor',
    architecture: null,
    processNode: null,
    cpuCores: null,
    gpuModel: null,
    createdAt: new Date('2026-01-01'),
  },
  _count: { listings: 1 },
} satisfies RouterOutput['devices']['get']['devices'][number]

const loadSocs = vi.fn()
const update = vi.fn()

function mount() {
  render(
    <DeviceModal
      isOpen
      editId={device.id}
      deviceData={device}
      onClose={vi.fn()}
      onSuccess={vi.fn()}
    />,
    {
      wrapper: createApiWrapper({
        'deviceBrands.get': () => [{ id: 'brand-1', name: 'Brand' }],
        'socs.options': loadSocs,
        'devices.update': update,
      }),
    },
  )
  return userEvent.setup()
}

describe('device form SoC lookup', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    loadSocs.mockResolvedValue({ socs: [], hasMore: false })
    update.mockResolvedValue(device)
  })

  it('shows the current SoC without loading the list', async () => {
    mount()
    expect(screen.getByRole('combobox', { name: 'SoC (Optional)' })).toHaveTextContent(
      'Vendor Selected',
    )
    expect(loadSocs).not.toHaveBeenCalled()
  })

  it('searches the server and submits a SoC from later in the catalog', async () => {
    loadSocs.mockImplementation(async ({ search }: { search?: string }) => ({
      socs:
        search === 'Rare' ? [{ id: 'rare-soc', name: 'Rare Chip', manufacturer: 'Vendor' }] : [],
      hasMore: false,
    }))
    const user = mount()
    await user.click(screen.getByRole('combobox', { name: 'SoC (Optional)' }))
    await user.keyboard('Rare')
    await user.click(await screen.findByRole('option', { name: 'Vendor Rare Chip' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({
        id: device.id,
        brandId: device.brandId,
        modelName: device.modelName,
        socId: 'rare-soc',
      }),
    )
    expect(loadSocs).toHaveBeenLastCalledWith({
      search: 'Rare',
      limit: LOOKUP_PAGINATION.DEFAULT_LIMIT,
      offset: 0,
    })
  })
})
