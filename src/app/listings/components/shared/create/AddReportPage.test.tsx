import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { getQueryKey } from '@trpc/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AVERAGE_FPS_FIELD_NAME, EMULATOR_VERSION_FIELD_NAME } from '@/constants/customFields'
import storageKeys from '@/data/storageKeys'
import { createLastEmulatorSettings } from '@/features/reports/last-settings/shared/settings'
import {
  createStorage,
  customField,
  emulatorId,
  fieldId,
  userId,
} from '@/features/reports/last-settings/tests/fixtures'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type ApiAnswers, createApiWrapper, createTestQueryClient } from '@/test/api'
import { type RouterInput, type RouterOutput } from '@/types/trpc'
import { ApprovalStatus, CustomFieldType, PcOs, Role } from '@orm'
import { AddReportPage } from './AddReportPage'
import type * as Clerk from '@clerk/nextjs'

const mocks = vi.hoisted(() => ({
  pathname: '/listings/new',
  search: '',
  isAuthLoaded: true,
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
  customField(10, CustomFieldType.TEXT, {
    name: EMULATOR_VERSION_FIELD_NAME,
    label: 'Emulator Version',
  }),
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
  usePathname: () => mocks.pathname,
  useSearchParams: () => new URLSearchParams(mocks.search),
}))
vi.mock('@clerk/nextjs', async (importOriginal) => ({
  ...(await importOriginal<typeof Clerk>()),
  useAuth: () => ({ isLoaded: mocks.isAuthLoaded }),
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
let isViewerFailing = false
let presets: object[] = []
let lastReport: object | null = null
let myDevices: { deviceId: string; device: typeof device }[] = []

function getAnswers(): ApiAnswers {
  const pagination = { hasNextPage: false }
  return {
    'users.me': () => {
      if (isViewerFailing) throw new Error('No connection')
      return { id: userId, role: Role.USER }
    },
    'games.byId': () => game,
    'games.get': () => ({ games: [game], pagination }),
    'emulators.get': () => ({
      emulators: otherEmulator ? [emulator, otherEmulator.emulator] : [emulator],
      pagination,
    }),
    'emulators.byId': () => emulator,
    'reportHistory.lastReports': () => ({ handheld: lastReport, pc: null }),
    'devices.options': () => ({ devices: [device], hasMore: false }),
    'cpus.options': () => ({ cpus: [cpu], hasMore: false }),
    'gpus.options': () => ({ gpus: [], hasMore: false }),
    'customFieldDefinitions.getByEmulator': (input) =>
      (input as RouterInput['customFieldDefinitions']['getByEmulator']).emulatorId ===
      otherEmulator?.emulator.id
        ? otherEmulator.definitions
        : definitions,
    'performanceScales.get': () => performance,
    'pcListings.presets.get': () => presets,
    'userPreferences.get': () => ({ devicePreferences: myDevices }),
    'listings.create': (input) => mocks.handheld(input as RouterInput['listings']['create']),
    'pcListings.create': (input) => mocks.pc(input as RouterInput['pcListings']['create']),
  }
}

beforeEach(() => {
  storage.clear()
  vi.clearAllMocks()
  emulator.name = 'Test Emulator'
  presets = []
  myDevices = []
  isViewerFailing = false
  mocks.isAuthLoaded = true
  mocks.search = `gameId=${game.id}`
  lastReport = null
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

function openPage(kind: 'handheld' | 'pc', queryClient = createTestQueryClient()) {
  mocks.pathname = kind === 'handheld' ? '/listings/new' : '/pc-listings/new'
  return render(<AddReportPage />, { wrapper: createApiWrapper(getAnswers(), queryClient) })
}

function getNote() {
  return screen.getByRole('textbox', { name: 'Note' })
}

async function showAllSettings() {
  fireEvent.click(await screen.findByRole('radio', { name: /^All/ }))
}

async function prepareForm(kind: 'handheld' | 'pc') {
  const queryClient = createTestQueryClient()
  openPage(kind, queryClient)
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Game' })).toHaveTextContent(game.title),
  )
  await chooseOption('Emulator', emulator.name, new RegExp(emulator.name))
  await screen.findByLabelText('Emulator Version')
  await showAllSettings()
  if (kind === 'handheld') await chooseOption('Device', 'Test', /Test device/)
  else {
    await chooseOption('Processor', 'Test', /Test CPU/)
    fireEvent.change(screen.getByLabelText('Version of the operating system'), {
      target: { value: 'Windows 11' },
    })
  }
  fireEvent.click(await screen.findByRole('slider', { name: 'Rating' }))
  fireEvent.change(getNote(), { target: { value: 'Keep these report notes' } })
  return { queryClient }
}

it('keeps the form when the account cannot be loaded again', async () => {
  const { queryClient } = await prepareForm('handheld')
  isViewerFailing = true
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: getQueryKey(api.users.me) })
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

  expect(queryClient.getQueryState(getQueryKey(api.users.me, undefined, 'query'))?.status).toBe(
    'error',
  )
  expect(getNote()).toHaveValue('Keep these report notes')
})

function getFeature(choice: 'Not set' | 'Off' | 'On') {
  const group = screen.getByRole('radiogroup', { name: 'Enable feature' })
  return within(group).getByRole('radio', { name: choice })
}

it.each([
  ['handheld', `/listings/${fieldId(40)}/added`],
  ['pc', `/pc-listings/${fieldId(40)}/added`],
] as const)('says what happens next after a %s report is sent', async (kind, href) => {
  await prepareForm(kind)
  fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))

  await waitFor(() => expect(mocks.push).toHaveBeenCalledExactlyOnceWith(href))
  // The page can be shown again by Back, so the sent report must not be left in it.
  await waitFor(() => expect(getNote()).toHaveValue(''))
})

describe.each(['handheld', 'pc'] as const)('%s last emulator settings', (kind) => {
  it('applies settings only on request and preserves the other report fields', async () => {
    storage.setItem(settingsKey, JSON.stringify(createLastEmulatorSettings(values)))
    await prepareForm(kind)
    expect(screen.getByLabelText('Emulator Version')).toHaveValue('')
    expect(getFeature('On')).toBeChecked()
    expect(screen.getByRole('slider', { name: 'Scale slider' })).toHaveValue('5')
    fireEvent.click(await screen.findByRole('button', { name: 'Use my last settings' }))
    expect(screen.getByLabelText('Emulator Version')).toHaveValue('1.2.3')
    expect(getFeature('Off')).toBeChecked()
    expect(screen.getByRole('slider', { name: 'Scale slider' })).toHaveValue('0')
    expect(getNote()).toHaveValue('Keep these report notes')
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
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
    expect(screen.getByRole('combobox', { name: 'Backend' })).toHaveTextContent('Not set')
    fireEvent.click(getFeature('Off'))
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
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
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
    expect(await screen.findAllByText('Enable feature is required')).toHaveLength(2)
    expect(kind === 'handheld' ? mocks.handheld : mocks.pc).not.toHaveBeenCalled()
  })

  it('keeps manual custom settings instead of offering to overwrite them', async () => {
    storage.setItem(settingsKey, JSON.stringify(createLastEmulatorSettings(values)))
    await prepareForm(kind)
    await screen.findByRole('button', { name: 'Use my last settings' })
    fireEvent.change(screen.getByLabelText('Emulator Version'), {
      target: { value: 'Manual version' },
    })
    expect(screen.queryByRole('button', { name: 'Use my last settings' })).not.toBeInTheDocument()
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
    await showAllSettings()
    await screen.findByLabelText('New field')
    expect(screen.getByLabelText('Emulator Version')).toHaveValue('Manual version')
    expect(screen.queryByRole('button', { name: 'Use my last settings' })).not.toBeInTheDocument()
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
    await chooseOption('Emulator', other.name, /Other Emulator/)
    await showAllSettings()
    expect(await screen.findByLabelText('Other setting 21')).toHaveValue('')
    fireEvent.change(screen.getByLabelText('Other setting 24'), { target: { value: 'New' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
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
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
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
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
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
      fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
      await waitFor(() => expect(mocks.push).toHaveBeenCalled())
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
    fireEvent.change(screen.getByLabelText('Import file'), { target: { files: [file] } })
  })
}

async function closeSummary(title: string) {
  const summary = await screen.findByRole('dialog', { name: title })
  fireEvent.click(within(summary).getByRole('button', { name: 'Done' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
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
    await closeSummary('1 setting filled in')
    expect(getFeature('Off')).toBeChecked()
    await act(async () => older.resolve(shaderCacheOn))
    expect(getFeature('Off')).toBeChecked()
  })

  it('drops an import when another emulator was chosen in the meantime', async () => {
    emulator.name = 'Eden'
    definitions[1].name = 'disk_shader_cache'
    otherEmulator = { emulator: { ...emulator, id: fieldId(60), name: 'Another' }, definitions: [] }
    await prepareForm(kind)
    const config = Promise.withResolvers<string>()
    await importConfig(() => config.promise)
    await chooseOption('Emulator', 'Another', /Another/)
    await chooseOption('Emulator', 'Eden', /Eden/)
    await showAllSettings()
    await screen.findByRole('radiogroup', { name: 'Enable feature' })
    await act(async () => config.resolve(shaderCacheOff))
    expect(getFeature('On')).toBeChecked()
  })

  it('keeps the answers when the same emulator is chosen again', async () => {
    await prepareForm(kind)
    fireEvent.click(getFeature('Off'))
    await chooseOption('Emulator', emulator.name, new RegExp(emulator.name))
    expect(getFeature('Off')).toBeChecked()
  })

  it('keeps an imported configuration instead of replacing it with saved settings', async () => {
    emulator.name = 'Eden'
    definitions[1].name = 'disk_shader_cache'
    storage.setItem(settingsKey, JSON.stringify(createLastEmulatorSettings(values)))
    await prepareForm(kind)
    await screen.findByRole('button', { name: 'Use my last settings' })
    await importConfig(async () => '[Renderer]\nuse_disk_shader_cache=true\n')
    await closeSummary('1 setting filled in')
    expect(getFeature('On')).toBeChecked()
    expect(screen.queryByRole('button', { name: 'Use my last settings' })).not.toBeInTheDocument()
  })

  it('keeps an answer when the imported file does not contain that setting', async () => {
    emulator.name = 'Eden'
    definitions[1].name = 'disk_shader_cache'
    await prepareForm(kind)
    fireEvent.click(getFeature('Off'))
    expect(getFeature('Off')).toBeChecked()
    await importConfig(async () => '[Renderer]\nbackend=1\n')
    await closeSummary('0 settings filled in')
    expect(getFeature('Off')).toBeChecked()
  })

  it('asks to review only required fields that are still empty after an import', async () => {
    emulator.name = 'Eden'
    definitions[1].isRequired = true
    const audio = customField(13, CustomFieldType.TEXT, { label: 'Audio', isRequired: true })
    definitions.push({ ...audio, emulator, category: null })
    await prepareForm(kind)
    await importConfig(async () => '[Renderer]\nbackend=1\n')
    const summary = await screen.findByRole('dialog')
    expect(within(summary).getByText('Still empty, 1')).toBeInTheDocument()

    fireEvent.click(within(summary).getByRole('button', { name: /Audio/ }))
    await waitFor(() => expect(screen.getByLabelText(/^Audio/)).toHaveFocus())
  })
})

it('waits for the session before it takes any input', async () => {
  mocks.isAuthLoaded = false
  const view = openPage('handheld')
  await act(async () => {})
  expect(screen.queryByRole('heading', { name: 'Add report' })).toBeNull()

  mocks.isAuthLoaded = true
  view.rerender(<AddReportPage />)
  expect(await screen.findByRole('heading', { name: 'Add report' })).toBeInTheDocument()
})

it('keeps what is filled in when the kind of report changes', async () => {
  const replaceState = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {})
  const queryClient = createTestQueryClient()
  const view = openPage('handheld', queryClient)
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Game' })).toHaveTextContent(game.title),
  )
  await chooseOption('Emulator', emulator.name, new RegExp(emulator.name))
  await chooseOption('Device', 'Test', /Test device/)
  fireEvent.change(getNote(), { target: { value: 'Runs well' } })

  fireEvent.click(screen.getByRole('radio', { name: 'PC Report' }))
  expect(replaceState).toHaveBeenLastCalledWith(null, '', '/pc-listings/new')
  mocks.pathname = '/pc-listings/new'
  view.rerender(<AddReportPage />)
  expect(screen.getByRole('combobox', { name: 'Processor' })).toBeInTheDocument()
  expect(screen.queryByRole('combobox', { name: 'Device' })).toBeNull()
  expect(screen.getByRole('combobox', { name: 'Emulator' })).toHaveTextContent(emulator.name)
  expect(getNote()).toHaveValue('Runs well')

  mocks.pathname = '/listings/new'
  view.rerender(<AddReportPage />)
  expect(screen.getByRole('combobox', { name: 'Device' })).toHaveTextContent('Test device')
  replaceState.mockRestore()
})

it('starts with the only device of the reporter', async () => {
  myDevices = [{ deviceId: device.id, device }]
  openPage('handheld')
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Device' })).toHaveTextContent('Test device'),
  )
  expect(screen.getByRole('combobox', { name: 'Device' })).toHaveAccessibleDescription(
    /^Your device\./,
  )
})

it('fills in a PC preset and shows it as chosen until a part changes', async () => {
  const preset = {
    id: fieldId(50),
    name: 'Desk PC',
    cpuId: cpu.id,
    cpu,
    gpuId: null,
    gpu: null,
    memorySize: 32,
    os: PcOs.LINUX,
    osVersion: 'Fedora 43',
  }
  presets = [preset]
  openPage('pc')
  fireEvent.click(await screen.findByRole('radio', { name: 'Desk PC' }))
  expect(screen.getByRole('combobox', { name: 'Processor' })).toHaveTextContent('Test CPU')
  expect(screen.getByLabelText('Memory in GB')).toHaveValue(32)
  expect(screen.getByLabelText('Version of the operating system')).toHaveValue('Fedora 43')
  expect(screen.getByRole('radio', { name: 'Desk PC' })).toBeChecked()

  fireEvent.change(screen.getByLabelText('Memory in GB'), { target: { value: '64' } })
  expect(screen.getByRole('radio', { name: 'No preset' })).toBeChecked()
})

it('starts with the only emulator for the system, which can still be opened', async () => {
  openPage('handheld')
  const field = await screen.findByRole('combobox', { name: 'Emulator' })
  await waitFor(() => expect(field).toHaveTextContent(emulator.name))
  fireEvent.click(field)
  expect(await screen.findByRole('option', { name: emulator.name })).toBeInTheDocument()
})

it('asks for the game before the emulator', async () => {
  mocks.search = ''
  openPage('handheld')
  const field = await screen.findByRole('combobox', { name: 'Emulator' })
  expect(field).toHaveTextContent('Choose a game first')
  fireEvent.click(field)
  expect(screen.getByText('Choose a game first.')).toBeInTheDocument()
})

it('lists what is missing, in the order of the page, with a way to each field', async () => {
  otherEmulator = { emulator: { ...emulator, id: fieldId(20), name: 'Other' }, definitions: [] }
  openPage('pc')
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Game' })).toHaveTextContent(game.title),
  )
  await screen.findByRole('slider', { name: 'Rating' })
  fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))

  const summary = await screen.findByRole('alert')
  await waitFor(() => expect(summary).toHaveFocus())
  expect(
    within(summary)
      .getAllByRole('button')
      .map((link) => link.textContent),
  ).toEqual([
    'Choose an emulator',
    'Choose a processor',
    'Enter the version of the operating system',
    'The report needs a rating',
  ])

  fireEvent.click(within(summary).getByRole('button', { name: 'The report needs a rating' }))
  expect(screen.getByRole('slider', { name: 'Rating' })).toHaveFocus()

  await chooseOption('Emulator', emulator.name, new RegExp(emulator.name))
  await waitFor(() =>
    expect(within(summary).queryByRole('button', { name: 'Choose an emulator' })).toBeNull(),
  )
})

describe('starting from the last report', () => {
  const averageFps = customField(14, CustomFieldType.TEXT, {
    name: AVERAGE_FPS_FIELD_NAME,
    label: 'Average FPS',
  })

  beforeEach(() => {
    definitions.push({ ...averageFps, emulator, category: null })
    lastReport = {
      createdAt: new Date('2026-11-12T12:00:00Z'),
      emulator,
      device,
      customFieldValues: [
        { customFieldDefinition: fields[0], value: '1.2.3' },
        { customFieldDefinition: fields[1], value: false },
        { customFieldDefinition: averageFps, value: '60' },
      ],
    }
  })

  it('needs only a rating, and never takes over how the last game ran', async () => {
    openPage('handheld')
    expect(await screen.findByText('Test brand Test device, Test Emulator 1.2.3')).toBeVisible()
    expect(screen.getAllByText(/from your report of/i)).toHaveLength(2)
    expect(screen.queryByRole('combobox', { name: 'Device' })).toBeNull()
    expect(screen.getByLabelText('Average FPS')).toHaveValue('')
    expect(screen.getByRole('slider', { name: 'Rating' })).toHaveAttribute(
      'aria-valuetext',
      'Not chosen',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
    await waitFor(() => expect(screen.getByRole('slider', { name: 'Rating' })).toHaveFocus())
    expect(mocks.handheld).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('slider', { name: 'Rating' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
    await waitFor(() => expect(mocks.handheld).toHaveBeenCalledOnce())
    expect(mocks.handheld).toHaveBeenCalledWith(
      expect.objectContaining({
        deviceId: device.id,
        emulatorId,
        customFieldValues: [
          { customFieldDefinitionId: fieldId(10), value: '1.2.3' },
          { customFieldDefinitionId: fieldId(11), value: false },
          { customFieldDefinitionId: fieldId(12), value: 5 },
          { customFieldDefinitionId: fieldId(14), value: null },
        ],
      }),
    )
  })

  it('opens the fields on request', async () => {
    openPage('handheld')
    fireEvent.click(
      await screen.findByRole('button', { name: 'Change the hardware or the emulator' }),
    )
    expect(screen.getByRole('combobox', { name: 'Device' })).toHaveTextContent('Test device')
    expect(screen.getByLabelText('Emulator Version')).toHaveValue('1.2.3')
  })

  it('leaves the emulator open when it does not run the system of the game', async () => {
    const { systems } = emulator
    emulator.systems = [{ id: fieldId(36), name: 'Another system' }]
    try {
      openPage('handheld')
      await waitFor(() =>
        expect(screen.getByRole('combobox', { name: 'Device' })).toHaveTextContent('Test device'),
      )
      expect(screen.getByRole('combobox', { name: 'Emulator' })).not.toHaveTextContent(
        emulator.name,
      )
    } finally {
      emulator.systems = systems
    }
  })

  it('does not keep a draft of what was only filled in', async () => {
    openPage('handheld')
    await screen.findByText('Test brand Test device, Test Emulator 1.2.3')
    await new Promise((resolve) => setTimeout(resolve, 400))
    expect(screen.queryByRole('button', { name: 'Discard draft' })).toBeNull()
  })
})

describe('settings', () => {
  it('lists changed settings, resets them and adds others', async () => {
    openPage('handheld')
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Game' })).toHaveTextContent(game.title),
    )
    await chooseOption('Emulator', emulator.name, new RegExp(emulator.name))
    expect(await screen.findByRole('radio', { name: /^Changed/ })).toBeChecked()
    expect(screen.queryByRole('radiogroup', { name: 'Enable feature' })).toBeNull()

    await chooseOption('Add a changed setting', 'feature', /Enable feature/)
    expect(getFeature('On')).toBeChecked()
    fireEvent.click(getFeature('Off'))
    fireEvent.click(screen.getByRole('button', { name: 'Set Enable feature to its default value' }))
    expect(screen.queryByRole('radiogroup', { name: 'Enable feature' })).toBeNull()
    await showAllSettings()
    expect(getFeature('On')).toBeChecked()
  })
})

describe('drafts', () => {
  async function writeDraft() {
    const view = openPage('handheld')
    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Game' })).toHaveTextContent(game.title),
    )
    fireEvent.change(getNote(), { target: { value: 'Half a report' } })
    expect(await screen.findByText('Draft saved in this browser.')).toBeInTheDocument()
    view.unmount()
  }

  it('opens again with what was filled in, until it is discarded', async () => {
    await writeDraft()
    mocks.search = ''
    openPage('handheld')
    expect(await screen.findByRole('textbox', { name: 'Note' })).toHaveValue('Half a report')
    expect(screen.getByRole('combobox', { name: 'Game' })).toHaveTextContent(game.title)

    fireEvent.click(screen.getByRole('button', { name: 'Discard draft' }))
    expect(getNote()).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Discard draft' })).toBeNull()
  })

  it('is offered, not opened, when the address asks for another game', async () => {
    await writeDraft()
    mocks.search = `gameId=${fieldId(39)}`
    openPage('handheld')
    expect(await screen.findByText(/You have a draft for Test game/)).toBeInTheDocument()
    expect(getNote()).toHaveValue('')

    fireEvent.click(screen.getByRole('button', { name: 'Open draft' }))
    expect(getNote()).toHaveValue('Half a report')
    expect(screen.queryByRole('button', { name: 'Open draft' })).toBeNull()
  })

  it('is gone once the report is sent', async () => {
    await prepareForm('handheld')
    await screen.findByRole('button', { name: 'Discard draft' })
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
    await waitFor(() => expect(mocks.push).toHaveBeenCalled())
    expect(storage.getItem(`${storageKeys.newListing.draft}:${userId}:handheld`)).toBe('null')
  })
})
