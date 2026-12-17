import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NewPcListingPage from '@/app/pc-listings/new/NewPcListingPage'
import storageKeys from '@/data/storageKeys'
import { createLastEmulatorSettings } from '@/features/reports/last-settings/shared/settings'
import {
  createStorage,
  customField,
  emulatorId,
  fieldId,
  userId,
} from '@/features/reports/last-settings/tests/fixtures'
import toast from '@/lib/toast'
import { type ApiAnswers, createApiWrapper, createTestQueryClient } from '@/test/api'
import { type RouterInput, type RouterOutput } from '@/types/trpc'
import { ApprovalStatus, CustomFieldType } from '@orm'
import NewListingPage from './NewListingPage'
import type * as Clerk from '@clerk/nextjs'

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  handheld:
    vi.fn<
      (
        input: RouterInput['listings']['create'],
      ) => Promise<
        Pick<RouterOutput['listings']['create'], 'id' | 'authorId' | 'emulatorId' | 'gameId'>
      >
    >(),
  pc: vi.fn<
    (
      input: RouterInput['pcListings']['create'],
    ) => Promise<Pick<RouterOutput['pcListings']['create'], 'id' | 'authorId' | 'emulatorId'>>
  >(),
}))
const storage = createStorage()
Object.defineProperty(window, 'localStorage', { value: storage, configurable: true })
const game = {
  id: fieldId(30),
  title: 'Test game',
  system: { id: fieldId(31), name: 'Test system' },
  status: ApprovalStatus.APPROVED,
}
const emulator = { id: emulatorId, name: 'Test Emulator', systems: [game.system], logo: null }
const device = {
  id: fieldId(32),
  modelName: 'Test device',
  brand: { id: fieldId(33), name: 'Test brand' },
  soc: { id: fieldId(34), name: 'Test chip', manufacturer: 'Test manufacturer' },
}
const cpu = {
  id: fieldId(35),
  modelName: 'Test CPU',
  brand: { id: fieldId(33), name: 'Test brand' },
}
const performance = [{ id: 1, label: 'Perfect', rank: 5, description: null }]
const fields = [
  customField(10, CustomFieldType.TEXT, { label: 'Emulator Version' }),
  customField(11, CustomFieldType.BOOLEAN, { label: 'Enable feature', defaultValue: true }),
  customField(12, CustomFieldType.RANGE, {
    label: 'Scale',
    rangeMin: 0,
    rangeMax: 10,
    defaultValue: 5,
  }),
]
let definitions = fields.map((field) => ({ ...field, emulator, category: null }))
let otherEmulator: { emulator: typeof emulator; definitions: typeof definitions } | null = null
const values = [
  { customFieldDefinitionId: fieldId(10), value: '1.2.3' },
  { customFieldDefinitionId: fieldId(11), value: false },
  { customFieldDefinitionId: fieldId(12), value: 0 },
]
const settingsKey = `${storageKeys.newListing.lastUsedEmulatorSettings}:${userId}:${emulatorId}`
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
  useSearchParams: () => new URLSearchParams('gameId=00000000-0000-4000-a000-000000000030'),
}))
vi.mock('@clerk/nextjs', async (importOriginal) => ({
  ...(await importOriginal<typeof Clerk>()),
  useAuth: () => ({ isLoaded: true }),
}))
vi.mock('@/lib/toast', () => ({
  default: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() },
}))
vi.mock('@/lib/dynamic-imports', async () => ({
  MarkdownEditor: (await import('@/components/ui/form/MarkdownEditor')).MarkdownEditor,
}))
vi.mock('@/features/human-verification/client', () => ({
  useSubmitWithHumanVerification: () =>
    async function submit<T>(operation: (token?: string) => Promise<T>) {
      return operation()
    },
}))
function getAnswers(): ApiAnswers {
  const pagination = { hasNextPage: false }
  return {
    'users.me': () => ({ id: userId }),
    'games.byId': () => game,
    'games.get': () => ({ games: [game], pagination }),
    'emulators.get': () => ({
      emulators: otherEmulator ? [emulator, otherEmulator.emulator] : [emulator],
      pagination,
    }),
    'devices.options': () => ({ devices: [device], hasMore: false }),
    'cpus.options': () => ({ cpus: [cpu], hasMore: false }),
    'gpus.options': () => ({ gpus: [], hasMore: false }),
    'customFieldDefinitions.getByEmulator': (input) =>
      (input as RouterInput['customFieldDefinitions']['getByEmulator']).emulatorId ===
      otherEmulator?.emulator.id
        ? otherEmulator.definitions
        : definitions,
    'performanceScales.get': () => performance,
    'pcListings.presets.get': () => [],
    'listings.create': (input) => mocks.handheld(input as RouterInput['listings']['create']),
    'pcListings.create': (input) => mocks.pc(input as RouterInput['pcListings']['create']),
  }
}

beforeEach(() => {
  storage.clear()
  vi.clearAllMocks()
  emulator.name = 'Test Emulator'
  otherEmulator = null
  definitions = fields.map((field) => ({ ...field, emulator, category: null }))
  mocks.handheld
    .mockReset()
    .mockImplementation(async (input: RouterInput['listings']['create']) => ({
      ...input,
      id: fieldId(40),
      authorId: userId,
    }))
  mocks.pc.mockReset().mockImplementation(async (input: RouterInput['pcListings']['create']) => ({
    ...input,
    id: fieldId(40),
    authorId: userId,
  }))
})

async function chooseOption(label: string, query: string, option: RegExp) {
  fireEvent.click(await screen.findByRole('combobox', { name: label }))
  fireEvent.change(screen.getByRole('combobox', { name: /^Search/ }), { target: { value: query } })
  fireEvent.click(await screen.findByRole('option', { name: option }))
}

async function prepareForm(kind: 'handheld' | 'pc') {
  const queryClient = createTestQueryClient()
  render(kind === 'handheld' ? <NewListingPage /> : <NewPcListingPage />, {
    wrapper: createApiWrapper(getAnswers(), queryClient),
  })
  await screen.findByText(game.title)
  await chooseOption('Emulator', emulator.name, new RegExp(emulator.name))
  await screen.findByLabelText('Emulator Version')
  if (kind === 'handheld') await chooseOption('Device', 'Test', /Test device/)
  else {
    await chooseOption('CPU *', 'Test', /Test CPU/)
    fireEvent.change(screen.getByPlaceholderText(/Windows 11 Pro/), {
      target: { value: 'Windows 11' },
    })
  }
  fireEvent.change(screen.getByRole('combobox', { name: 'Performance' }), {
    target: { value: '1' },
  })
  fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'Keep these report notes' } })
  return { queryClient }
}

function getFeature(choice: 'Not set' | 'Off' | 'On') {
  const group = screen.getByRole('radiogroup', { name: 'Enable feature' })
  return within(group).getByRole('radio', { name: choice })
}

it.each([
  ['handheld', 'Handheld Report', `/listings/${fieldId(40)}`],
  ['pc', 'PC Report', `/pc-listings/${fieldId(40)}`],
] as const)('opens the new %s report after it is submitted', async (kind, label, href) => {
  await prepareForm(kind)
  fireEvent.click(screen.getByRole('button', { name: 'Create Compatibility Report' }))

  await waitFor(() => expect(mocks.push).toHaveBeenCalledExactlyOnceWith(href))
  expect(toast.success).toHaveBeenCalledExactlyOnceWith(`${label} submitted for review.`)
})

describe.each(['handheld', 'pc'] as const)('%s last emulator settings', (kind) => {
  it('applies settings only on request and preserves the other report fields', async () => {
    storage.setItem(settingsKey, JSON.stringify(createLastEmulatorSettings(values)))
    await prepareForm(kind)
    expect(screen.getByLabelText('Emulator Version')).toHaveValue('')
    expect(getFeature('On')).toBeChecked()
    expect(screen.getByRole('slider', { name: 'Scale slider' })).toHaveValue('5')
    fireEvent.click(await screen.findByRole('button', { name: 'Use last settings' }))
    expect(screen.getByLabelText('Emulator Version')).toHaveValue('1.2.3')
    expect(getFeature('Off')).toBeChecked()
    expect(screen.getByRole('slider', { name: 'Scale slider' })).toHaveValue('0')
    expect(screen.getByLabelText('Notes')).toHaveValue('Keep these report notes')
    fireEvent.click(screen.getByRole('button', { name: 'Create Compatibility Report' }))
    const mutation = kind === 'handheld' ? mocks.handheld : mocks.pc
    await waitFor(() => expect(mutation).toHaveBeenCalledOnce())
    expect(mutation).toHaveBeenCalledWith(
      expect.objectContaining({
        gameId: game.id,
        emulatorId,
        performanceId: 1,
        notes: 'Keep these report notes',
        customFieldValues: values,
        ...(kind === 'handheld' ? { deviceId: device.id } : { cpuId: cpu.id, memorySize: 16 }),
      }),
    )
    await waitFor(() => expect(mocks.push).toHaveBeenCalled())
  })

  it('does not answer settings that nobody filled in', async () => {
    const choice = customField(13, CustomFieldType.SELECT, {
      label: 'Backend',
      options: [{ value: 'vulkan', label: 'Vulkan' }],
    })
    definitions = [
      ...definitions.map((field) => ({ ...field, defaultValue: null })),
      { ...choice, emulator, category: null },
    ]
    await prepareForm(kind)
    expect(getFeature('Not set')).toBeChecked()
    expect(screen.getByRole('spinbutton', { name: 'Scale' })).toHaveValue(null)
    expect(screen.getByRole('combobox', { name: 'Backend' })).toHaveDisplayValue('Not set')
    fireEvent.click(getFeature('Off'))
    fireEvent.click(screen.getByRole('button', { name: 'Create Compatibility Report' }))
    const mutation = kind === 'handheld' ? mocks.handheld : mocks.pc
    await waitFor(() => expect(mutation).toHaveBeenCalledOnce())
    expect(mutation).toHaveBeenCalledWith(
      expect.objectContaining({
        customFieldValues: [
          { customFieldDefinitionId: fieldId(10), value: null },
          { customFieldDefinitionId: fieldId(11), value: false },
          { customFieldDefinitionId: fieldId(12), value: null },
          { customFieldDefinitionId: fieldId(13), value: null },
        ],
      }),
    )
  })

  it('asks for an answer to a required setting that has no default', async () => {
    definitions[1].isRequired = true
    definitions[1].defaultValue = null
    await prepareForm(kind)
    const group = screen.getByRole('radiogroup', { name: 'Enable feature' })
    expect(within(group).queryByRole('radio', { name: 'Not set' })).not.toBeInTheDocument()
    expect(within(group).queryByRole('radio', { checked: true })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Create Compatibility Report' }))
    expect(await screen.findByText('Enable feature is required')).toBeInTheDocument()
    expect(kind === 'handheld' ? mocks.handheld : mocks.pc).not.toHaveBeenCalled()
  })

  it('keeps manual custom settings instead of offering to overwrite them', async () => {
    storage.setItem(settingsKey, JSON.stringify(createLastEmulatorSettings(values)))
    await prepareForm(kind)
    await screen.findByRole('button', { name: 'Use last settings' })
    fireEvent.change(screen.getByLabelText('Emulator Version'), {
      target: { value: 'Manual version' },
    })
    expect(screen.queryByRole('button', { name: 'Use last settings' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Emulator Version')).toHaveValue('Manual version')
  })

  it('retains a manual draft when refreshed definitions reset form dirtiness', async () => {
    storage.setItem(settingsKey, JSON.stringify(createLastEmulatorSettings(values)))
    const { queryClient } = await prepareForm(kind)
    fireEvent.change(screen.getByLabelText('Emulator Version'), {
      target: { value: 'Manual version' },
    })
    definitions = [
      ...definitions,
      {
        ...customField(13, CustomFieldType.TEXT, { label: 'New field' }),
        emulator,
        category: null,
      },
    ]
    await act(() => queryClient.invalidateQueries())
    await screen.findByLabelText('New field')
    expect(screen.getByLabelText('Emulator Version')).toHaveValue('Manual version')
    expect(screen.queryByRole('button', { name: 'Use last settings' })).not.toBeInTheDocument()
  })

  it('starts with clean settings after switching to an emulator that has more of them', async () => {
    const other = { ...emulator, id: fieldId(20), name: 'Other Emulator' }
    const otherFields = [21, 22, 23, 24].map((id) =>
      customField(id, CustomFieldType.TEXT, { label: `Other setting ${id}` }),
    )
    otherEmulator = {
      emulator: other,
      definitions: otherFields.map((field) => ({ ...field, emulator: other, category: null })),
    }
    await prepareForm(kind)
    fireEvent.change(screen.getByLabelText('Emulator Version'), { target: { value: '1.2.3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Change emulator' }))
    await chooseOption('Emulator', other.name, /Other Emulator/)
    expect(await screen.findByLabelText('Other setting 21')).toHaveValue('')
    fireEvent.change(screen.getByLabelText('Other setting 24'), { target: { value: 'New' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create Compatibility Report' }))
    const mutation = kind === 'handheld' ? mocks.handheld : mocks.pc
    await waitFor(() => expect(mutation).toHaveBeenCalledOnce())
    expect(mutation).toHaveBeenCalledWith(
      expect.objectContaining({
        emulatorId: other.id,
        customFieldValues: [
          { customFieldDefinitionId: fieldId(21), value: null },
          { customFieldDefinitionId: fieldId(22), value: null },
          { customFieldDefinitionId: fieldId(23), value: null },
          { customFieldDefinitionId: fieldId(24), value: 'New' },
        ],
      }),
    )
  })

  it('saves the submitted snapshot only after a successful report', async () => {
    await prepareForm(kind)
    const submitted = Promise.withResolvers<Awaited<ReturnType<typeof mocks.handheld>>>()
    const mutation = kind === 'handheld' ? mocks.handheld : mocks.pc
    mutation.mockImplementation(() => submitted.promise)
    fireEvent.change(screen.getByLabelText('Emulator Version'), {
      target: { value: 'Submitted version' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create Compatibility Report' }))
    await waitFor(() => expect(mutation).toHaveBeenCalledOnce())
    expect(storage.getItem(settingsKey)).toBeNull()
    fireEvent.change(screen.getByLabelText('Emulator Version'), {
      target: { value: 'Later unsubmitted draft' },
    })
    await act(async () =>
      submitted.resolve({
        id: fieldId(40),
        authorId: userId,
        emulatorId,
        gameId: game.id,
      }),
    )
    await waitFor(() => expect(mocks.push).toHaveBeenCalled())
    expect(JSON.parse(storage.getItem(settingsKey) ?? '{}')).toEqual({
      version: 1,
      values: [
        { customFieldDefinitionId: fieldId(10), value: 'Submitted version' },
        { customFieldDefinitionId: fieldId(11), value: true },
        { customFieldDefinitionId: fieldId(12), value: 5 },
      ],
    })
  })

  it('does not save values from a failed report', async () => {
    const previous = createLastEmulatorSettings(values)
    storage.setItem(settingsKey, JSON.stringify(previous))
    await prepareForm(kind)
    const mutation = kind === 'handheld' ? mocks.handheld : mocks.pc
    mutation.mockRejectedValueOnce(new Error('Report rejected'))
    fireEvent.change(screen.getByLabelText('Emulator Version'), {
      target: { value: 'Failed version' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create Compatibility Report' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(JSON.parse(storage.getItem(settingsKey) ?? '{}')).toEqual(previous)
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('continues successful navigation when saving the snapshot fails', async () => {
    await prepareForm(kind)
    const write = vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage is full', 'QuotaExceededError')
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Create Compatibility Report' }))
      await waitFor(() => expect(mocks.push).toHaveBeenCalled())
      expect(toast.success).toHaveBeenCalled()
      expect(toast.error).not.toHaveBeenCalled()
      expect(toast.warning).toHaveBeenCalledWith(
        'Report submitted, but your last emulator settings could not be saved.',
      )
    } finally {
      write.mockRestore()
      warn.mockRestore()
    }
  })
})

async function importConfig(readText: () => Promise<string>) {
  const file = new File([], 'config.ini', { type: 'text/plain' })
  Object.defineProperty(file, 'text', { value: readText })
  await act(async () => {
    fireEvent.change(screen.getByLabelText(/Import Eden config/), { target: { files: [file] } })
  })
}

const shaderCacheOff = '[Renderer]\nuse_disk_shader_cache=false\n'
const shaderCacheOn = '[Renderer]\nuse_disk_shader_cache=true\n'

describe.each(['handheld', 'pc'] as const)('%s configuration import', (kind) => {
  it('keeps the settings of the newest file when an older one is read later', async () => {
    emulator.name = 'Eden'
    definitions[1].name = 'disk_shader_cache'
    await prepareForm(kind)
    const older = Promise.withResolvers<string>()
    await importConfig(() => older.promise)
    await importConfig(async () => shaderCacheOff)
    expect(getFeature('Off')).toBeChecked()
    await act(async () => older.resolve(shaderCacheOn))
    expect(getFeature('Off')).toBeChecked()
  })

  it('drops an import when the emulator was chosen again in the meantime', async () => {
    emulator.name = 'Eden'
    definitions[1].name = 'disk_shader_cache'
    await prepareForm(kind)
    const config = Promise.withResolvers<string>()
    await importConfig(() => config.promise)
    fireEvent.click(screen.getByRole('button', { name: 'Change emulator' }))
    await chooseOption('Emulator', 'Eden', /Eden/)
    await screen.findByRole('radiogroup', { name: 'Enable feature' })
    await act(async () => config.resolve(shaderCacheOff))
    expect(getFeature('On')).toBeChecked()
  })

  it('keeps an imported configuration instead of replacing it with saved settings', async () => {
    emulator.name = 'Eden'
    definitions[1].name = 'disk_shader_cache'
    storage.setItem(settingsKey, JSON.stringify(createLastEmulatorSettings(values)))
    await prepareForm(kind)
    await screen.findByRole('button', { name: 'Use last settings' })
    await importConfig(async () => '[Renderer]\nuse_disk_shader_cache=true\n')
    await screen.findByText(/Filled 0 fields/)
    expect(getFeature('On')).toBeChecked()
    expect(screen.queryByRole('button', { name: 'Use last settings' })).not.toBeInTheDocument()
  })

  it('keeps an answer when the imported file does not contain that setting', async () => {
    emulator.name = 'Eden'
    definitions[1].name = 'disk_shader_cache'
    await prepareForm(kind)
    fireEvent.click(getFeature('Off'))
    expect(getFeature('Off')).toBeChecked()
    await importConfig(async () => '[Renderer]\nbackend=1\n')
    await screen.findByText(/Filled 0 fields/)
    expect(getFeature('Off')).toBeChecked()
  })

  it('asks to review only required fields that are still empty after an import', async () => {
    emulator.name = 'Eden'
    definitions[1].isRequired = true
    const audio = customField(13, CustomFieldType.TEXT, { label: 'Audio', isRequired: true })
    definitions.push({ ...audio, emulator, category: null })
    await prepareForm(kind)
    await importConfig(async () => '[Renderer]\nbackend=1\n')
    expect(await screen.findByText(/Missing:/)).toHaveTextContent('Missing: Audio.')
    expect(toast.info).toHaveBeenCalledExactlyOnceWith('Review manually: Audio')
  })
})
