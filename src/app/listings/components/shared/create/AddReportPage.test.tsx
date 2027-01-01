import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { getQueryKey } from '@trpc/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AVERAGE_FPS_FIELD_NAME } from '@/constants/customFields'
import storageKeys from '@/data/storageKeys'
import {
  customField,
  emulatorId,
  fieldId,
  userId,
} from '@/features/reports/last-settings/tests/fixtures'
import { api } from '@/lib/api'
import { createTestQueryClient } from '@/test/api'
import { CustomFieldType, PcOs } from '@orm'
import {
  chooseOption,
  cpu,
  device,
  emulator,
  expectGame,
  fields,
  game,
  getFeature,
  getNote,
  gpu,
  mocks,
  openPage,
  prepareForm,
  resetPage,
  server,
  showAllSettings,
  storage,
  submit,
  waitForLaterChanges,
} from './tests/add-report-page'

beforeEach(resetPage)

it('keeps the form when the account cannot be loaded again', async () => {
  const { queryClient } = await prepareForm('handheld')
  server.isViewerFailing = true
  await act(async () => {
    await queryClient.invalidateQueries({ queryKey: getQueryKey(api.users.me) })
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

  expect(queryClient.getQueryState(getQueryKey(api.users.me, undefined, 'query'))?.status).toBe(
    'error',
  )
  expect(getNote()).toHaveValue('Keep these report notes')
})

it.each([
  ['handheld', `/listings/${fieldId(40)}/added`],
  ['pc', `/pc-listings/${fieldId(40)}/added`],
] as const)('says what happens next after a %s report is sent', async (kind, href) => {
  await prepareForm(kind)
  submit()

  await waitFor(() => expect(mocks.push).toHaveBeenCalledExactlyOnceWith(href))
  // The page can be shown again by Back, so the sent report must not be left in it.
  await waitFor(() => expect(getNote()).toHaveValue(''))
})

it('waits for the session before it takes any input', async () => {
  mocks.isAuthLoaded = false
  const view = openPage('handheld')
  await act(async () => {})
  expect(screen.queryByRole('heading', { name: 'Add report' })).toBeNull()

  mocks.isAuthLoaded = true
  view.rerenderPage()
  expect(await screen.findByRole('heading', { name: 'Add report' })).toBeInTheDocument()
})

it('keeps what is filled in when the kind of report changes', async () => {
  const replaceState = vi.spyOn(window.history, 'replaceState').mockImplementation(() => {})
  const queryClient = createTestQueryClient()
  const view = openPage('handheld', queryClient)
  await expectGame()
  await chooseOption('Emulator', emulator.name, new RegExp(emulator.name))
  await chooseOption('Device', 'Test', /Test device/)
  fireEvent.change(getNote(), { target: { value: 'Runs well' } })

  fireEvent.click(screen.getByRole('radio', { name: 'PC Report' }))
  expect(replaceState).toHaveBeenLastCalledWith(null, '', '/pc-listings/new')
  mocks.pathname = '/pc-listings/new'
  view.rerenderPage()
  expect(screen.getByRole('combobox', { name: 'Processor' })).toBeInTheDocument()
  expect(screen.queryByRole('combobox', { name: 'Device' })).toBeNull()
  expect(screen.getByRole('combobox', { name: 'Emulator' })).toHaveTextContent(emulator.name)
  expect(getNote()).toHaveValue('Runs well')

  mocks.pathname = '/listings/new'
  view.rerenderPage()
  expect(screen.getByRole('combobox', { name: 'Device' })).toHaveTextContent('Test device')
  replaceState.mockRestore()
})

it('starts with the only device of the reporter', async () => {
  server.myDevices = [{ deviceId: device.id, device }]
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
  server.presets = [preset]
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

it('fills in the only emulator for the system of a game that is chosen later', async () => {
  mocks.search = ''
  openPage('handheld')
  await screen.findByRole('combobox', { name: 'Game' })
  await chooseOption('Game', 'Test', /Test game/)
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Emulator' })).toHaveTextContent(emulator.name),
  )
})

it('keeps settings that were changed while the only emulator was loading', async () => {
  mocks.search = ''
  const lookup = Promise.withResolvers<void>()
  server.onlyEmulatorLookup = lookup.promise
  openPage('handheld')
  await chooseOption('Game', 'Test', /Test game/)
  await chooseOption('Emulator', emulator.name, new RegExp(emulator.name))
  await showAllSettings()
  fireEvent.click(getFeature('Off'))
  await act(async () => lookup.resolve())
  await waitForLaterChanges()
  expect(getFeature('Off')).toBeChecked()
})

it('lists what is missing, in the order of the page, with a way to each field', async () => {
  server.otherEmulator = {
    emulator: { ...emulator, id: fieldId(20), name: 'Other' },
    definitions: [],
  }
  openPage('pc')
  await expectGame()
  await screen.findByRole('slider', { name: 'Rating' })
  submit()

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
    server.definitions.push({ ...averageFps, emulator, category: null })
    server.lastReport = {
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

    submit()
    await waitFor(() => expect(screen.getByRole('slider', { name: 'Rating' })).toHaveFocus())
    expect(mocks.handheld).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('slider', { name: 'Rating' }))
    submit()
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

  it('takes over the whole PC and needs only a rating', async () => {
    server.lastReport = null
    server.lastPcReport = {
      createdAt: new Date('2026-11-12T12:00:00Z'),
      emulator,
      cpu,
      gpu,
      memorySize: 64,
      os: PcOs.LINUX,
      osVersion: 'Fedora 43',
      customFieldValues: [{ customFieldDefinition: fields[0], value: '1.2.3' }],
    }
    openPage('pc')
    fireEvent.click(await screen.findByRole('slider', { name: 'Rating' }))
    expect(screen.queryByRole('combobox', { name: 'Processor' })).toBeNull()
    submit()

    await waitFor(() => expect(mocks.pc).toHaveBeenCalledOnce())
    expect(mocks.pc).toHaveBeenCalledWith(
      expect.objectContaining({
        cpuId: cpu.id,
        gpuId: gpu.id,
        memorySize: 64,
        os: PcOs.LINUX,
        osVersion: 'Fedora 43',
        emulatorId,
        customFieldValues: expect.arrayContaining([
          { customFieldDefinitionId: fieldId(10), value: '1.2.3' },
        ]),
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
    await waitForLaterChanges()
    expect(screen.queryByRole('button', { name: 'Discard draft' })).toBeNull()
  })
})

describe('drafts', () => {
  async function writeDraft() {
    const view = openPage('handheld')
    await expectGame()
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

  it('keeps an older draft when the new one could not be saved', async () => {
    await writeDraft()
    mocks.search = `gameId=${fieldId(39)}`
    openPage('handheld')
    await screen.findByRole('button', { name: 'Open draft' })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const write = vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError')
    })
    fireEvent.change(getNote(), { target: { value: 'New' } })
    await waitForLaterChanges()
    write.mockRestore()
    warn.mockRestore()
    fireEvent.change(getNote(), { target: { value: '' } })
    await waitForLaterChanges()

    expect(storage.getItem(`${storageKeys.newListing.draft}:${userId}:handheld`)).toContain(
      'Half a report',
    )
  })

  it('is gone once the report is sent', async () => {
    const { unmount } = await prepareForm('handheld')
    await screen.findByRole('button', { name: 'Discard draft' })
    submit()
    await waitFor(() => expect(mocks.push).toHaveBeenCalled())
    unmount()

    openPage('handheld')
    expect(await screen.findByRole('textbox', { name: 'Note' })).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Discard draft' })).toBeNull()
  })
})
