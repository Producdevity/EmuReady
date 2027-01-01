import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, vi } from 'vitest'
import * as z from 'zod'
import { AddReportPage } from '@/app/listings/components/shared/create/AddReportPage'
import { forgetLinkConfig } from '@/app/listings/components/shared/create/link-storage'
import { EMULATOR_VERSION_FIELD_NAME } from '@/constants/customFields'
import storageKeys from '@/data/storageKeys'
import {
  createStorage,
  customField,
  emulatorId,
  fieldId,
  userId,
} from '@/features/reports/last-settings/tests/fixtures'
import toast from '@/lib/toast'
import { type ApiAnswers, createApiWrapper, createTestQueryClient } from '@/test/api'
import { ApprovalStatus, CustomFieldType, Role } from '@orm'
import type * as Clerk from '@clerk/nextjs'

export type Kind = 'handheld' | 'pc'

const mocks = vi.hoisted(() => ({
  pathname: '/listings/new',
  search: '',
  isAuthLoaded: true,
  push: vi.fn(),
  handheld: vi.fn<(input: unknown) => unknown>(),
  pc: vi.fn<(input: unknown) => unknown>(),
}))

// The mocks in this file only reach modules that load after it, so tests take the toast from here.
export { mocks, toast }

const ById = z.object({ id: z.string() })
const ByEmulator = z.object({ emulatorId: z.string() })
const EmulatorSearch = z.object({ systemId: z.string().optional(), limit: z.number().optional() })

export const storage = createStorage()
Object.defineProperty(window, 'localStorage', { value: storage, configurable: true })
export const game = {
  id: fieldId(30),
  title: 'Test game',
  system: { id: fieldId(31), name: 'Test system' },
  status: ApprovalStatus.APPROVED,
}
export const emulator = {
  id: emulatorId,
  name: 'Test Emulator',
  systems: [game.system],
  logo: null,
}
export const device = {
  id: fieldId(32),
  modelName: 'Test device',
  brand: { id: fieldId(33), name: 'Test brand' },
  soc: { id: fieldId(34), name: 'Test chip', manufacturer: 'Test manufacturer' },
}
export const cpu = {
  id: fieldId(35),
  modelName: 'Test CPU',
  brand: { id: fieldId(33), name: 'Test brand' },
}
export const gpu = {
  id: fieldId(37),
  modelName: 'Test GPU',
  brand: { id: fieldId(33), name: 'Test brand' },
}
const performance = [{ id: 1, label: 'Perfect', rank: 5, description: null }]
export const fields = [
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

function toDefinitions(list: typeof fields, owner = emulator) {
  return list.map((field) => ({ ...field, emulator: owner, category: null }))
}

interface Server {
  definitions: ReturnType<typeof toDefinitions>
  otherEmulator: {
    emulator: typeof emulator
    definitions: ReturnType<typeof toDefinitions>
  } | null
  isViewerFailing: boolean
  gameFailures: number
  settingsFailures: number
  driverLookup: Promise<null> | null
  onlyEmulatorLookup: Promise<void> | null
  presets: object[]
  lastReport: object | null
  lastPcReport: object | null
  myDevices: { deviceId: string; device: typeof device }[]
}

function getServer(): Server {
  return {
    definitions: toDefinitions(fields),
    otherEmulator: null,
    isViewerFailing: false,
    gameFailures: 0,
    settingsFailures: 0,
    driverLookup: null,
    onlyEmulatorLookup: null,
    presets: [],
    lastReport: null,
    lastPcReport: null,
    myDevices: [],
  }
}

/** What the server answers in the current test. */
export const server = getServer()
export const values = [
  { customFieldDefinitionId: fieldId(10), value: '1.2.3' },
  { customFieldDefinitionId: fieldId(11), value: false },
  { customFieldDefinitionId: fieldId(12), value: 0 },
]
export const settingsKey = `${storageKeys.newListing.lastUsedEmulatorSettings}:${userId}:${emulatorId}`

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

function findById<T extends { id: string }>(record: T) {
  return (input: unknown) => {
    if (ById.parse(input).id !== record.id) throw new Error('Not found')
    return record
  }
}

function getAnswers(): ApiAnswers {
  const pagination = { hasNextPage: false }
  return {
    'users.me': () => {
      if (server.isViewerFailing) throw new Error('No connection')
      return { id: userId, role: Role.USER }
    },
    'games.byId': (input) => {
      if (server.gameFailures > 0) {
        server.gameFailures -= 1
        throw new Error('No connection')
      }
      return findById(game)(input)
    },
    'devices.byId': findById(device),
    'cpus.byId': findById(cpu),
    'gpus.byId': findById(gpu),
    'games.get': () => ({ games: [game], pagination }),
    'emulators.get': async (input) => {
      const { systemId, limit } = EmulatorSearch.parse(input)
      if (limit === 2) await server.onlyEmulatorLookup
      const emulators = server.otherEmulator
        ? [emulator, server.otherEmulator.emulator]
        : [emulator]
      return {
        emulators: emulators.filter(({ systems }) =>
          systems.some((system) => !systemId || system.id === systemId),
        ),
        pagination,
      }
    },
    'emulators.byId': findById(emulator),
    'reportHistory.lastReports': () => ({ handheld: server.lastReport, pc: server.lastPcReport }),
    'devices.options': () => ({ devices: [device], hasMore: false }),
    'cpus.options': () => ({ cpus: [cpu], hasMore: false }),
    'gpus.options': () => ({ gpus: [], hasMore: false }),
    'customFieldDefinitions.getByEmulator': (input) => {
      if (server.settingsFailures > 0) {
        server.settingsFailures -= 1
        throw new Error('No connection')
      }
      const { emulatorId: id } = ByEmulator.parse(input)
      return id === server.otherEmulator?.emulator.id
        ? server.otherEmulator.definitions
        : server.definitions
    },
    'performanceScales.get': () => performance,
    'driverVersions.byFilename': () => server.driverLookup,
    'pcListings.presets.get': () => server.presets,
    'userPreferences.get': () => ({ devicePreferences: server.myDevices }),
    'listings.create': mocks.handheld,
    'pcListings.create': mocks.pc,
  }
}

export function resetPage() {
  storage.clear()
  vi.clearAllMocks()
  forgetLinkConfig()
  window.history.replaceState(null, '', '/')
  emulator.name = 'Test Emulator'
  Object.assign(server, getServer())
  mocks.isAuthLoaded = true
  mocks.search = `gameId=${game.id}`
  for (const create of [mocks.handheld, mocks.pc]) {
    create.mockReset().mockImplementation((input) => ({
      ...ByEmulator.parse(input),
      id: fieldId(40),
      authorId: userId,
    }))
  }
}

export async function chooseOption(label: string, query: string, option: RegExp) {
  fireEvent.click(await screen.findByRole('combobox', { name: label }))
  fireEvent.change(screen.getByRole('combobox', { name: /^Search/ }), { target: { value: query } })
  fireEvent.click(await screen.findByRole('option', { name: option }))
}

export function openPage(kind: Kind, queryClient = createTestQueryClient()) {
  mocks.pathname = kind === 'handheld' ? '/listings/new' : '/pc-listings/new'
  const view = render(<AddReportPage />, { wrapper: createApiWrapper(getAnswers(), queryClient) })
  return { ...view, rerenderPage: () => view.rerender(<AddReportPage />) }
}

export function waitForLaterChanges() {
  return act(() => new Promise((resolve) => setTimeout(resolve, 400)))
}

export function getNote() {
  return screen.getByRole('textbox', { name: 'Note' })
}

export async function showAllSettings() {
  fireEvent.click(await screen.findByRole('radio', { name: /^All/ }))
}

export async function prepareForm(kind: Kind) {
  const queryClient = createTestQueryClient()
  const { unmount } = openPage(kind, queryClient)
  await expectGame()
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
  return { queryClient, unmount }
}

export function getFeature(choice: 'Not set' | 'Off' | 'On') {
  const group = screen.getByRole('radiogroup', { name: 'Enable feature' })
  return within(group).getByRole('radio', { name: choice })
}

export async function expectGame() {
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Game' })).toHaveTextContent(game.title),
  )
}

export function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
}

export async function closeSummary(title: string) {
  const summary = await screen.findByRole('dialog', { name: title })
  fireEvent.click(within(summary).getByRole('button', { name: 'Done' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
}

export const shaderCacheOff = '[Renderer]\nuse_disk_shader_cache=false\n'
export const shaderCacheOn = '[Renderer]\nuse_disk_shader_cache=true\n'
