import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { DRIVER_VERSION_FIELD_NAME } from '@/constants/customFields'
import { REPORT_KINDS } from '@/data/report-kinds'
import { emulatorId, fieldId } from '@/features/reports/last-settings/tests/fixtures'
import { createTestQueryClient } from '@/test/api'
import { PcOs } from '@orm'
import {
  type Kind,
  chooseOption,
  closeSummary,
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
  resetPage,
  server,
  shaderCacheOff,
  shaderCacheOn,
  showAllSettings,
  submit,
  waitForLaterChanges,
} from './tests/add-report-page'

beforeEach(resetPage)

const hardware: Record<Kind, Record<string, string>> = {
  handheld: { deviceId: device.id },
  pc: { cpuId: cpu.id, gpuId: gpu.id },
}
const allParts = getAllParts('handheld')

function getAllParts(kind: Kind) {
  return { gameId: game.id, ...hardware[kind], emulatorId }
}

function setAddress(parts: Record<string, string>, config?: string, kind: Kind = 'handheld') {
  mocks.search = new URLSearchParams(parts).toString()
  const fragment = config === undefined ? '' : `#config=${config}`
  window.history.replaceState(null, '', `${REPORT_KINDS[kind].path}/new?${mocks.search}${fragment}`)
}

function openLink(parts: Record<string, string>, config?: string, kind: Kind = 'handheld') {
  setAddress(parts, config, kind)
  return openPage(kind)
}

function encode(text: string) {
  return Buffer.from(text).toString('base64url')
}

function expectHardware(kind: Kind) {
  if (kind === 'handheld') {
    expect(screen.getByRole('combobox', { name: 'Device' })).toHaveTextContent('Test device')
    return
  }
  expect(screen.getByRole('combobox', { name: 'Processor' })).toHaveTextContent('Test CPU')
  expect(screen.getByRole('combobox', { name: 'Graphics card' })).toHaveTextContent('Test GPU')
}

beforeEach(() => {
  emulator.name = 'Eden'
  server.definitions[1].name = 'disk_shader_cache'
})

describe.each(['handheld', 'pc'] as const)('%s', (kind) => {
  it('fills in all parts and sends them only when the reporter submits', async () => {
    const { unmount } = openLink(getAllParts(kind), encode(shaderCacheOff), kind)
    await closeSummary('1 setting filled in')
    await expectGame()
    expectHardware(kind)
    expect(screen.queryByText(/^Not filled in/)).toBeNull()
    expect(window.location.hash).toBe('')
    expect(mocks[kind]).not.toHaveBeenCalled()

    if (kind === 'pc') {
      fireEvent.change(screen.getByLabelText('Version of the operating system'), {
        target: { value: 'Windows 11' },
      })
    }
    fireEvent.click(await screen.findByRole('slider', { name: 'Rating' }))
    submit()
    await waitFor(() => expect(mocks.push).toHaveBeenCalled())
    expect(mocks[kind]).toHaveBeenCalledWith(
      expect.objectContaining({
        ...getAllParts(kind),
        customFieldValues: expect.arrayContaining([
          { customFieldDefinitionId: fieldId(11), value: false },
        ]),
      }),
    )
    unmount()

    openPage(kind)
    await expectGame()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('names the parts it could not fill in', async () => {
    const removed = fieldId(99)
    openLink(
      {
        gameId: 'malformed',
        deviceId: removed,
        cpuId: removed,
        gpuId: removed,
        emulatorId: removed,
      },
      encode(shaderCacheOff),
      kind,
    )
    const names =
      kind === 'handheld'
        ? 'game, device, emulator, settings'
        : 'game, processor, graphics card, emulator, settings'
    expect(await screen.findByText(`Not filled in from the link: ${names}.`)).toBeInTheDocument()
  })

  it('wins over the last report', async () => {
    const older = { id: fieldId(70), name: 'Older emulator', systems: [game.system], logo: null }
    const report = { createdAt: new Date(), emulator: older, customFieldValues: [] }
    server.lastReport = {
      ...report,
      device: { ...device, id: fieldId(71), modelName: 'Older device' },
    }
    server.lastPcReport = {
      ...report,
      cpu: { ...cpu, id: fieldId(72), modelName: 'Older CPU' },
      gpu,
      memorySize: 64,
      os: PcOs.LINUX,
      osVersion: 'Fedora 43',
    }
    openLink(getAllParts(kind), undefined, kind)
    await expectGame()
    expectHardware(kind)
    expect(screen.getByRole('combobox', { name: 'Emulator' })).toHaveTextContent('Eden')
    if (kind === 'pc') expect(screen.getByLabelText('Memory in GB')).toHaveValue(16)
  })

  it('leaves parts it could not fill in empty, also with a last report', async () => {
    const report = { createdAt: new Date(), emulator, customFieldValues: [] }
    server.lastReport = { ...report, device }
    server.lastPcReport = {
      ...report,
      cpu,
      gpu,
      memorySize: 64,
      os: PcOs.LINUX,
      osVersion: 'Fedora 43',
    }
    server.myDevices = [{ deviceId: device.id, device }]
    const removed = Object.keys(hardware[kind]).map((name) => [name, fieldId(99)])
    openLink(
      { gameId: game.id, ...Object.fromEntries(removed), emulatorId: fieldId(99) },
      undefined,
      kind,
    )
    await expectGame()
    await waitForLaterChanges()
    expect(screen.getByRole('combobox', { name: 'Emulator' })).toHaveTextContent(
      'Choose an emulator',
    )
    expect(screen.queryByText(/Test (device|CPU|GPU)/)).toBeNull()
    if (kind === 'pc') expect(screen.getByLabelText('Memory in GB')).toHaveValue(16)
  })
})

it('does not mix a processor it could not fill in with the last PC', async () => {
  const report = { createdAt: new Date(), emulator, customFieldValues: [] }
  server.lastPcReport = {
    ...report,
    cpu,
    gpu,
    memorySize: 64,
    os: PcOs.LINUX,
    osVersion: 'Fedora 43',
  }
  openLink({ gameId: game.id, cpuId: fieldId(99) }, undefined, 'pc')
  await expectGame()
  expect(screen.queryByText(/Test (CPU|GPU)/)).toBeNull()
  expect(screen.getByLabelText('Memory in GB')).toHaveValue(16)
})

it('does not take the memory and the processor of a PC with another graphics card', async () => {
  const report = { createdAt: new Date(), emulator, customFieldValues: [] }
  server.lastPcReport = {
    ...report,
    cpu,
    gpu: { ...gpu, id: fieldId(98) },
    memorySize: 64,
    os: PcOs.LINUX,
    osVersion: 'Fedora 43',
  }
  openLink({ gameId: game.id, gpuId: gpu.id }, undefined, 'pc')
  await expectGame()
  expect(screen.getByRole('combobox', { name: 'Processor' })).not.toHaveTextContent('Test CPU')
  expect(screen.getByLabelText('Memory in GB')).toHaveValue(16)
})

it('leaves an emulator it could not fill in empty for a game that is chosen later', async () => {
  openLink({ emulatorId: fieldId(99) })
  await chooseOption('Game', 'Test', /Test game/)
  await waitForLaterChanges()
  expect(screen.getByRole('combobox', { name: 'Emulator' })).toHaveTextContent('Choose an emulator')
})

it('keeps the emulator and its settings for the game that is chosen later', async () => {
  openLink({ emulatorId }, encode(shaderCacheOff))
  await closeSummary('1 setting filled in')
  expect(screen.getByRole('combobox', { name: 'Emulator' })).toHaveTextContent('Eden')
  await chooseOption('Game', 'Test', /Test game/)
  expect(screen.getByRole('combobox', { name: 'Emulator' })).toHaveTextContent('Eden')
  await showAllSettings()
  expect(getFeature('Off')).toBeChecked()
})

it('leaves out an emulator that does not run the system of the game', async () => {
  const { systems } = emulator
  emulator.systems = [{ id: fieldId(36), name: 'Another system' }]
  try {
    openLink(allParts, encode(shaderCacheOff))
    expect(
      await screen.findByText(
        'Not filled in from the link: emulator, settings. Eden does not run Test system.',
      ),
    ).toBeInTheDocument()
    await expectGame()
    expect(screen.getByRole('combobox', { name: 'Emulator' })).toHaveTextContent(
      'Choose an emulator',
    )
  } finally {
    emulator.systems = systems
  }
})

it('says why settings without a usable emulator are left out', async () => {
  const { unmount } = openLink({ gameId: game.id }, encode(shaderCacheOff))
  expect(await screen.findByText(/settings\. The link names no emulator\.$/)).toBeInTheDocument()
  unmount()

  emulator.name = 'Another'
  openLink(allParts, encode(shaderCacheOff))
  expect(
    await screen.findByText(/settings\. Settings of Another cannot be imported\.$/),
  ).toBeInTheDocument()
})

it('offers a draft, and opens it after a reload once the reporter went on with it', async () => {
  const first = openLink(allParts)
  await expectGame()
  fireEvent.change(getNote(), { target: { value: 'Older note' } })
  await waitForLaterChanges()
  first.unmount()

  const second = openLink(allParts, encode(shaderCacheOff))
  await closeSummary('1 setting filled in')
  await waitForLaterChanges()
  expect(getNote()).toHaveValue('')
  fireEvent.click(screen.getByRole('button', { name: 'Open draft' }))
  expect(getNote()).toHaveValue('Older note')
  await waitForLaterChanges()
  second.unmount()

  openPage('handheld')
  await waitFor(() => expect(getNote()).toHaveValue('Older note'))
})

it('has the settings again after a reload, and later opens the draft with them', async () => {
  const first = openLink(allParts, encode(shaderCacheOff))
  await closeSummary('1 setting filled in')
  first.unmount()

  const second = openPage('handheld')
  await closeSummary('1 setting filled in')
  fireEvent.change(getNote(), { target: { value: 'Runs well' } })
  await waitForLaterChanges()
  second.unmount()

  openPage('handheld')
  await waitFor(() => expect(getNote()).toHaveValue('Runs well'))
  await showAllSettings()
  expect(getFeature('Off')).toBeChecked()
  expect(screen.queryByText(/You have a draft/)).toBeNull()
})

it('has the settings again after a note was removed', async () => {
  const first = openLink(allParts, encode(shaderCacheOff))
  await closeSummary('1 setting filled in')
  fireEvent.change(getNote(), { target: { value: 'Runs well' } })
  await waitForLaterChanges()
  fireEvent.change(getNote(), { target: { value: '' } })
  await waitForLaterChanges()
  first.unmount()

  openPage('handheld')
  await closeSummary('1 setting filled in')
  await showAllSettings()
  expect(getFeature('Off')).toBeChecked()
})

it('opens the draft again after a reload when the reporter chose another device', async () => {
  const first = openLink({ ...allParts, deviceId: fieldId(99) })
  await expectGame()
  await chooseOption('Device', 'Test', /Test device/)
  fireEvent.change(getNote(), { target: { value: 'Runs well' } })
  await waitForLaterChanges()
  first.unmount()

  openPage('handheld')
  await waitFor(() => expect(getNote()).toHaveValue('Runs well'))
  expectHardware('handheld')
})

it('offers the draft when the same parts are linked with other settings', async () => {
  const queryClient = createTestQueryClient()
  setAddress(allParts, encode(shaderCacheOff))
  const first = openPage('handheld', queryClient)
  await closeSummary('1 setting filled in')
  fireEvent.change(getNote(), { target: { value: 'Runs well' } })
  await waitForLaterChanges()
  first.unmount()

  setAddress(allParts, encode(shaderCacheOn))
  await act(async () => openPage('handheld', queryClient))
  await closeSummary('1 setting filled in')
  expect(getNote()).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Open draft' })).toBeVisible()
})

it('offers a draft that replaced the one of the link', async () => {
  const parts = { ...allParts, deviceId: fieldId(99) }
  const linkPage = openLink(parts)
  await expectGame()
  fireEvent.change(getNote(), { target: { value: 'Runs well' } })
  fireEvent.click(await screen.findByRole('button', { name: 'Discard draft' }))
  linkPage.unmount()
  setAddress({})
  const plainPage = openPage('handheld')
  fireEvent.change(await screen.findByRole('textbox', { name: 'Note' }), {
    target: { value: 'Another report' },
  })
  await waitForLaterChanges()
  plainPage.unmount()

  openLink(parts)
  await expectGame()
  expect(getNote()).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Open draft' })).toBeVisible()
})

it('offers a PC draft that has nothing to do with the link', async () => {
  setAddress({})
  const pcPage = openPage('pc')
  fireEvent.change(await screen.findByRole('textbox', { name: 'Note' }), {
    target: { value: 'Older PC note' },
  })
  await waitForLaterChanges()
  pcPage.unmount()
  const handheldPage = openLink(allParts)
  await expectGame()
  fireEvent.change(getNote(), { target: { value: 'Runs well' } })
  await waitForLaterChanges()
  handheldPage.unmount()

  openPage('pc')
  await expectGame()
  expect(getNote()).toHaveValue('')
  expect(screen.getByRole('button', { name: 'Open draft' })).toBeVisible()
})

it('has the settings again after the draft was discarded', async () => {
  const first = openLink(allParts, encode(shaderCacheOff))
  await closeSummary('1 setting filled in')
  fireEvent.change(getNote(), { target: { value: 'Runs well' } })
  fireEvent.click(await screen.findByRole('button', { name: 'Discard draft' }))
  await closeSummary('1 setting filled in')
  first.unmount()

  openPage('handheld')
  await closeSummary('1 setting filled in')
  expect(getNote()).toHaveValue('')
})

it('keeps the link for later when the reporter goes on with an older draft', async () => {
  const first = openLink(allParts)
  await expectGame()
  fireEvent.change(getNote(), { target: { value: 'Older note' } })
  await waitForLaterChanges()
  first.unmount()

  const second = openLink(allParts, encode(shaderCacheOff))
  await closeSummary('1 setting filled in')
  fireEvent.click(screen.getByRole('button', { name: 'Open draft' }))
  fireEvent.change(getNote(), { target: { value: 'Older note, edited' } })
  await waitForLaterChanges()
  second.unmount()

  openPage('handheld')
  await waitFor(() => expect(getNote()).toHaveValue('Older note, edited'))
  fireEvent.click(screen.getByRole('button', { name: 'Discard draft' }))
  await closeSummary('1 setting filled in')
})

it('leaves a game that failed to load empty, also when it would load later', async () => {
  server.gameFailures = 1
  openLink(allParts)
  expect(await screen.findByText('Not filled in from the link: game.')).toBeInTheDocument()
  await waitForLaterChanges()
  expect(screen.getByRole('combobox', { name: 'Game' })).toHaveTextContent('Choose a game')
  await chooseOption('Game', 'Test', /Test game/)
  expect(screen.getByRole('combobox', { name: 'Emulator' })).toHaveTextContent('Eden')
})

it('says that the settings are missing when the emulator settings failed to load', async () => {
  server.settingsFailures = 1
  openLink(allParts, encode(shaderCacheOff))
  expect(
    await screen.findByText(
      'Not filled in from the link: settings. The settings of Eden failed to load. Reload the page to try again.',
    ),
  ).toBeInTheDocument()
  await waitForLaterChanges()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('tries the settings again after a reload and offers what was filled in without them', async () => {
  server.settingsFailures = 1
  const first = openLink(allParts, encode(shaderCacheOff))
  await screen.findByText(/Reload the page to try again/)
  fireEvent.change(getNote(), { target: { value: 'Runs well' } })
  await waitForLaterChanges()
  first.unmount()

  openPage('handheld')
  await closeSummary('1 setting filled in')
  fireEvent.click(screen.getByRole('button', { name: 'Open draft' }))
  expect(getNote()).toHaveValue('Runs well')
})

it('opens the draft that the reporter went on with, also when the settings failed before', async () => {
  const first = openLink(allParts)
  await expectGame()
  fireEvent.change(getNote(), { target: { value: 'Older note' } })
  await waitForLaterChanges()
  first.unmount()

  server.settingsFailures = 1
  const second = openLink(allParts, encode(shaderCacheOff))
  fireEvent.click(await screen.findByRole('button', { name: 'Open draft' }))
  fireEvent.change(getNote(), { target: { value: 'Newer note' } })
  await waitForLaterChanges()
  second.unmount()

  openPage('handheld')
  await waitFor(() => expect(getNote()).toHaveValue('Newer note'))
})

it('keeps a setting that was changed back to its default', async () => {
  const first = openLink(allParts, encode(shaderCacheOff))
  await closeSummary('1 setting filled in')
  await showAllSettings()
  fireEvent.click(getFeature('On'))
  await waitForLaterChanges()
  first.unmount()

  const second = openPage('handheld')
  await expectGame()
  fireEvent.change(getNote(), { target: { value: 'Runs well' } })
  await waitForLaterChanges()
  fireEvent.change(getNote(), { target: { value: '' } })
  await waitForLaterChanges()
  second.unmount()

  openPage('handheld')
  await expectGame()
  await showAllSettings()
  expect(getFeature('On')).toBeChecked()
})

it('starts again when another configuration is opened on the same page', async () => {
  openLink(allParts, encode(shaderCacheOff))
  await closeSummary('1 setting filled in')
  await act(async () => {
    setAddress(allParts, encode(shaderCacheOn))
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
  await closeSummary('1 setting filled in')
  await showAllSettings()
  expect(getFeature('On')).toBeChecked()
})

it('takes no input until the driver of the link is known', async () => {
  const lookup = Promise.withResolvers<null>()
  server.driverLookup = lookup.promise
  server.definitions[0].name = DRIVER_VERSION_FIELD_NAME
  openLink(allParts, encode('[GpuDriver]\ndriver_path=turnip.zip\n'))
  await waitForLaterChanges()
  expect(screen.queryByRole('textbox', { name: 'Note' })).toBeNull()

  await act(async () => lookup.resolve(null))
  await closeSummary('1 setting filled in')
  expect(getNote()).toBeVisible()
})

it('starts again when the address names other parts', async () => {
  const view = openLink(allParts)
  await expectGame()
  setAddress({ gameId: fieldId(98) })
  await act(async () => view.rerenderPage())
  expect(await screen.findByText('Not filled in from the link: game.')).toBeInTheDocument()
})

it('says that a broken configuration was not read', async () => {
  openLink(allParts, '%25%25')
  expect(await screen.findByText('The settings in the link could not be read.')).toHaveAttribute(
    'role',
    'alert',
  )
})

it('replaces only the settings it contains when the last report used the same emulator', async () => {
  server.lastReport = {
    createdAt: new Date(),
    emulator,
    device,
    customFieldValues: [
      { customFieldDefinition: fields[0], value: '1.2.3' },
      { customFieldDefinition: fields[1], value: true },
    ],
  }
  openLink(allParts, encode(shaderCacheOff))
  await closeSummary('1 setting filled in')
  expect(screen.getByText(/, Eden 1\.2\.3$/)).toBeVisible()
  expect(screen.getByText(/^The other settings are from your report of/)).toBeVisible()
  await showAllSettings()
  expect(getFeature('Off')).toBeChecked()
})
