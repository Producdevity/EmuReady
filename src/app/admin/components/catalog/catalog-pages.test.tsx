import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AdminBrandsClientPage from '@/app/admin/brands/AdminBrandsClientPage'
import { ProcessorsAdminPage } from '@/app/admin/components/processors'
import AdminDevicesClientPage from '@/app/admin/devices/AdminDevicesClientPage'
import AdminPerformanceClientPage from '@/app/admin/performance/AdminPerformanceClientPage'
import AdminSoCsClientPage from '@/app/admin/socs/AdminSoCsClientPage'
import AdminSystemsClientPage from '@/app/admin/systems/AdminSystemsClientPage'
import { ConfirmDialogProvider } from '@/components/ui'
import { LOOKUP_PAGINATION } from '@/data/constants'
import { type ApiAnswers, createApiWrapper } from '@/test/api'
import { pickChoice } from '@/test/choices'
import { PERMISSIONS } from '@/utils/permission-system'

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}))
vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const pagination = { total: 2, pages: 1, page: 1, limit: 20 }
const stats = () => ({ total: 2, withGames: 1, withoutGames: 1 })
const systems = [
  { id: 'switch', name: 'Nintendo Switch', key: 'nintendo_switch', _count: { games: 1234 } },
  { id: 'vita', name: 'PlayStation Vita', key: null, _count: { games: 0 } },
]
const create = vi.fn<(input: unknown) => unknown>()
const update = vi.fn<(input: unknown) => unknown>()
const remove = vi.fn<(input: unknown) => unknown>()

function show(page: ReactNode, answers: ApiAnswers) {
  window.history.replaceState(null, '', '/admin/catalog')
  render(<ConfirmDialogProvider>{page}</ConfirmDialogProvider>, {
    wrapper: createApiWrapper(answers),
  })
  return userEvent.setup()
}

function showSystems() {
  return show(<AdminSystemsClientPage />, {
    'systems.get': () => systems,
    'systems.stats': stats,
    'systems.create': create,
    'systems.update': update,
    'systems.delete': remove,
  })
}

beforeEach(() => {
  create.mockReset().mockReturnValue({ id: 'new-entry' })
  update.mockReset().mockReturnValue({ success: true })
  remove.mockReset().mockReturnValue({ success: true })
})

describe('catalog page', () => {
  it('opens the first entry and saves its changes', async () => {
    const user = showSystems()

    const name = await screen.findByRole('textbox', { name: 'Name' })
    expect(name).toHaveValue('Nintendo Switch')
    expect(screen.getByText('1,234 games')).toBeInTheDocument()
    await user.clear(name)
    await user.type(name, ' Switch ')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(update).toHaveBeenCalledExactlyOnceWith({
        id: 'switch',
        name: 'Switch',
        key: 'nintendo_switch',
      }),
    )
  })

  it('does not carry a draft into another entry', async () => {
    const user = showSystems()

    await user.type(await screen.findByRole('textbox', { name: 'Name' }), ' draft')
    await user.click(screen.getByRole('button', { name: /PlayStation Vita/ }))
    await user.click(await screen.findByRole('button', { name: 'Discard changes' }))

    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('PlayStation Vita'),
    )
  })

  it.each([/PlayStation Vita/, 'Add system'])(
    'keeps unsaved changes when %s is pressed',
    async (name) => {
      const user = showSystems()

      await user.type(await screen.findByRole('textbox', { name: 'Name' }), ' draft')
      await user.click(screen.getByRole('button', { name }))
      await user.click(await screen.findByRole('button', { name: 'Keep editing' }))

      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Nintendo Switch draft')
    },
  )

  it('does not ask after the changes were saved or taken back', async () => {
    const user = showSystems()
    const name = await screen.findByRole('textbox', { name: 'Name' })

    await user.type(name, '!')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(update).toHaveBeenCalledOnce())
    await user.type(name, '!{Backspace}')
    await user.click(screen.getByRole('button', { name: /PlayStation Vita/ }))

    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('PlayStation Vita')
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it('says what is missing before it adds an entry', async () => {
    const user = showSystems()

    await user.click(await screen.findByRole('button', { name: 'Add system' }))
    const form = screen.getByRole('form', { name: 'Add system' })
    await user.click(within(form).getByRole('button', { name: 'Add system' }))
    expect(within(form).getByText('Enter a name')).toBeInTheDocument()
    expect(create).not.toHaveBeenCalled()

    await user.type(within(form).getByRole('textbox', { name: 'Name' }), 'Game Boy')
    await user.click(within(form).getByRole('button', { name: 'Add system' }))
    await waitFor(() =>
      expect(create).toHaveBeenCalledExactlyOnceWith({ name: 'Game Boy', key: null }),
    )
  })

  it('keeps the fields and says why saving failed', async () => {
    update.mockImplementation(() => {
      throw new Error('System already exists')
    })
    const user = showSystems()

    await user.click(await screen.findByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('System already exists')
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Nintendo Switch')
  })

  it('deletes an unused entry after a question about it, and never one in use', async () => {
    const user = showSystems()

    expect(await screen.findByRole('button', { name: 'Delete' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: /PlayStation Vita/ }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete PlayStation Vita?' })
    expect(remove).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Delete system' }))

    await waitFor(() => expect(remove).toHaveBeenCalledExactlyOnceWith({ id: 'vita' }))
  })

  it('offers another try when the list fails to load', async () => {
    const load = vi.fn<(input: unknown) => unknown>(() => {
      throw new Error('Offline')
    })
    const user = show(<AdminSystemsClientPage />, { 'systems.get': load, 'systems.stats': stats })

    const retry = await screen.findByRole('button', { name: 'Try again' })
    load.mockReturnValue(systems)
    await user.click(retry)
    expect(await screen.findByRole('textbox', { name: 'Name' })).toHaveValue('Nintendo Switch')
  })
})

describe('brands', () => {
  it('asks for more than the first page of brands', async () => {
    const load = vi.fn<(input: unknown) => unknown>(() => [])
    show(<AdminBrandsClientPage />, { 'deviceBrands.get': load, 'deviceBrands.stats': stats })

    expect(await screen.findByText('No brands yet')).toBeInTheDocument()
    expect(load).toHaveBeenCalledWith(
      expect.objectContaining({ limit: LOOKUP_PAGINATION.MAX_LIMIT }),
    )
  })
})

describe('chips', () => {
  it('saves emptied details as empty', async () => {
    const chip = {
      id: 'chip',
      name: 'Snapdragon 8 Elite',
      manufacturer: 'Qualcomm',
      architecture: 'ARM64',
      processNode: '3nm',
      cpuCores: 8,
      gpuModel: 'Adreno 830',
      createdAt: new Date('2026-12-01'),
      _count: { devices: 0 },
    }
    const user = show(<AdminSoCsClientPage />, {
      'socs.get': () => ({ socs: [chip], pagination }),
      'socs.stats': stats,
      'socs.update': update,
    })

    for (const name of ['Process', 'CPU cores', 'Graphics']) {
      await user.clear(await screen.findByRole('textbox', { name }))
    }
    await user.click(screen.getByRole('radio', { name: 'Unknown' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(update).toHaveBeenCalledExactlyOnceWith({
        id: 'chip',
        name: 'Snapdragon 8 Elite',
        manufacturer: 'Qualcomm',
        architecture: null,
        processNode: null,
        cpuCores: null,
        gpuModel: null,
      }),
    )
  })
})

describe('devices', () => {
  it('finds a chip on the server and saves it', async () => {
    const device = {
      id: 'odin',
      brandId: 'ayn',
      modelName: 'Odin 2',
      socId: 'old',
      brand: { id: 'ayn', name: 'AYN' },
      soc: { id: 'old', name: 'Old Chip', manufacturer: 'Maker' },
      _count: { listings: 2 },
    }
    const loadChips = vi.fn<(input: unknown) => unknown>((input) => ({
      socs: JSON.stringify(input).includes('Rare')
        ? [{ id: 'rare', name: 'Rare Chip', manufacturer: 'Maker' }]
        : [],
      hasMore: false,
    }))
    const user = show(<AdminDevicesClientPage />, {
      'devices.get': () => ({ devices: [device], pagination }),
      'devices.stats': stats,
      'devices.update': update,
      'deviceBrands.get': () => [{ id: 'ayn', name: 'AYN' }],
      'socs.options': loadChips,
    })

    const chip = await screen.findByRole('combobox', { name: 'Chip, optional' })
    expect(chip).toHaveTextContent('Maker Old Chip')
    expect(loadChips).not.toHaveBeenCalled()
    await user.click(chip)
    await user.keyboard('Rare')
    await user.click(await screen.findByRole('option', { name: 'Maker Rare Chip' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(update).toHaveBeenCalledExactlyOnceWith({
        id: 'odin',
        brandId: 'ayn',
        modelName: 'Odin 2',
        socId: 'rare',
      }),
    )
  })
})

describe.each(['cpu', 'gpu'] as const)('%s page', (kind) => {
  it('saves to its own part of the catalog', async () => {
    const processor = {
      id: 'processor',
      modelName: 'Old model',
      brand: { id: 'amd', name: 'AMD' },
      pcListingCount: 0,
    }
    update.mockReturnValue(processor)
    const user = show(<ProcessorsAdminPage kind={kind} />, {
      [`${kind}s.get`]: () => ({ [`${kind}s`]: [processor], pagination }),
      [`${kind}s.stats`]: stats,
      [`${kind}s.update`]: update,
      'deviceBrands.get': () => [processor.brand],
    })

    const model = await screen.findByRole('textbox', { name: 'Model' })
    await user.clear(model)
    await user.type(model, 'New model')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(update).toHaveBeenCalledExactlyOnceWith({
        id: 'processor',
        brandId: 'amd',
        modelName: 'New model',
      }),
    )
  })
})

describe('ratings', () => {
  const ratings = [
    {
      id: 1,
      label: 'Perfect',
      rank: 1,
      description: 'Plays perfectly',
      _count: { listings: 2, pcListings: 1 },
    },
    { id: 2, label: 'Great', rank: 2, description: null, _count: { listings: 0, pcListings: 0 } },
  ]

  function showRatings() {
    return show(<AdminPerformanceClientPage />, {
      'users.me': () => ({ id: 'viewer', permissions: [PERMISSIONS.MANAGE_SYSTEMS] }),
      'performanceScales.getWithCounts': () => ratings,
      'performanceScales.get': () => ratings,
      'performanceScales.stats': stats,
      'performanceScales.update': update,
      'performanceScales.delete': remove,
    })
  }

  it('saves an emptied meaning as empty', async () => {
    const user = showRatings()

    await user.clear(await screen.findByRole('textbox', { name: 'Meaning, optional' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(update).toHaveBeenCalledExactlyOnceWith({
        id: 1,
        label: 'Perfect',
        rank: 1,
        description: null,
      }),
    )
  })

  it('moves the reports of a used rating before it deletes it', async () => {
    const user = showRatings()

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete the rating Perfect?' })
    expect(dialog).toHaveTextContent('2 Handheld Reports and 1 PC Report have this rating.')
    const submit = within(dialog).getByRole('button', { name: 'Move reports and delete' })
    expect(submit).toBeDisabled()
    pickChoice(within(dialog).getByLabelText('Move the reports to'), 'Great')
    await user.click(submit)

    await waitFor(() => expect(remove).toHaveBeenCalledExactlyOnceWith({ id: 1, replacementId: 2 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('asks a plain question for a rating without reports', async () => {
    const user = showRatings()

    await user.click(await screen.findByRole('button', { name: /Great/ }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(await screen.findByRole('button', { name: 'Delete rating' }))

    await waitFor(() => expect(remove).toHaveBeenCalledExactlyOnceWith({ id: 2 }))
  })
})
