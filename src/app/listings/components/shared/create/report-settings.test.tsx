import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createLastEmulatorSettings } from '@/features/reports/last-settings/shared/settings'
import {
  customField,
  emulatorId,
  fieldId,
  userId,
} from '@/features/reports/last-settings/tests/fixtures'
import { CustomFieldType } from '@orm'
import {
  chooseOption,
  closeSummary,
  cpu,
  device,
  emulator,
  expectGame,
  game,
  getFeature,
  getNote,
  mocks,
  openPage,
  prepareForm,
  resetPage,
  server,
  settingsKey,
  shaderCacheOff,
  shaderCacheOn,
  showAllSettings,
  storage,
  submit,
  toast,
  values,
} from './tests/add-report-page'

beforeEach(resetPage)

describe.each(['handheld', 'pc'] as const)('%s settings', (kind) => {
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
    submit()
    await waitFor(() => expect(mocks[kind]).toHaveBeenCalledOnce())
    expect(mocks[kind]).toHaveBeenCalledWith(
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

  it('asks for an answer to a required setting that has no default', async () => {
    server.definitions[1].isRequired = true
    server.definitions[1].defaultValue = null
    await prepareForm(kind)
    const group = screen.getByRole('radiogroup', { name: 'Enable feature' })
    expect(within(group).queryByRole('radio', { name: 'Not set' })).not.toBeInTheDocument()
    expect(within(group).queryByRole('radio', { checked: true })).not.toBeInTheDocument()
    submit()
    expect(await screen.findAllByText('Enable feature is required')).toHaveLength(2)
    expect(mocks[kind]).not.toHaveBeenCalled()
  })
})

it('lists changed settings, resets them and adds others', async () => {
  openPage('handheld')
  await expectGame()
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

describe('last settings', () => {
  it('does not answer settings that nobody filled in', async () => {
    const choice = customField(13, CustomFieldType.SELECT, {
      label: 'Backend',
      options: [{ value: 'vulkan', label: 'Vulkan' }],
    })
    server.definitions = [
      ...server.definitions.map((field) => ({ ...field, defaultValue: null })),
      { ...choice, emulator, category: null },
    ]
    await prepareForm('handheld')
    expect(getFeature('Not set')).toBeChecked()
    expect(screen.getByRole('spinbutton', { name: 'Scale' })).toHaveValue(null)
    expect(screen.getByRole('combobox', { name: 'Backend' })).toHaveTextContent('Not set')
    fireEvent.click(getFeature('Off'))
    submit()
    await waitFor(() => expect(mocks.handheld).toHaveBeenCalledOnce())
    expect(mocks.handheld).toHaveBeenCalledWith(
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

  it('keeps manual custom settings instead of offering to overwrite them', async () => {
    storage.setItem(settingsKey, JSON.stringify(createLastEmulatorSettings(values)))
    await prepareForm('handheld')
    await screen.findByRole('button', { name: 'Use my last settings' })
    fireEvent.change(screen.getByLabelText('Emulator Version'), {
      target: { value: 'Manual version' },
    })
    expect(screen.queryByRole('button', { name: 'Use my last settings' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Emulator Version')).toHaveValue('Manual version')
  })

  it('retains a manual draft when refreshed definitions reset form dirtiness', async () => {
    storage.setItem(settingsKey, JSON.stringify(createLastEmulatorSettings(values)))
    const { queryClient } = await prepareForm('handheld')
    fireEvent.change(screen.getByLabelText('Emulator Version'), {
      target: { value: 'Manual version' },
    })
    server.definitions = [
      ...server.definitions,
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
    server.otherEmulator = {
      emulator: other,
      definitions: otherFields.map((field) => ({ ...field, emulator: other, category: null })),
    }
    await prepareForm('handheld')
    fireEvent.change(screen.getByLabelText('Emulator Version'), { target: { value: '1.2.3' } })
    await chooseOption('Emulator', other.name, /Other Emulator/)
    await showAllSettings()
    expect(await screen.findByLabelText('Other setting 21')).toHaveValue('')
    fireEvent.change(screen.getByLabelText('Other setting 24'), { target: { value: 'New' } })
    submit()
    await waitFor(() => expect(mocks.handheld).toHaveBeenCalledOnce())
    expect(mocks.handheld).toHaveBeenCalledWith(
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
    await prepareForm('handheld')
    const submitted = Promise.withResolvers<unknown>()
    mocks.handheld.mockImplementation(() => submitted.promise)
    fireEvent.change(screen.getByLabelText('Emulator Version'), {
      target: { value: 'Submitted version' },
    })
    submit()
    await waitFor(() => expect(mocks.handheld).toHaveBeenCalledOnce())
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
    await prepareForm('handheld')
    mocks.handheld.mockRejectedValueOnce(new Error('Report rejected'))
    fireEvent.change(screen.getByLabelText('Emulator Version'), {
      target: { value: 'Failed version' },
    })
    submit()
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(JSON.parse(storage.getItem(settingsKey) ?? '{}')).toEqual(previous)
    expect(mocks.push).not.toHaveBeenCalled()
  })

  it('continues successful navigation when saving the snapshot fails', async () => {
    await prepareForm('handheld')
    const write = vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage is full', 'QuotaExceededError')
    })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      submit()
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

describe('configuration import', () => {
  it('keeps the settings of the newest file when an older one is read later', async () => {
    emulator.name = 'Eden'
    server.definitions[1].name = 'disk_shader_cache'
    await prepareForm('handheld')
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
    server.definitions[1].name = 'disk_shader_cache'
    server.otherEmulator = {
      emulator: { ...emulator, id: fieldId(60), name: 'Another' },
      definitions: [],
    }
    await prepareForm('handheld')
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
    await prepareForm('handheld')
    fireEvent.click(getFeature('Off'))
    await chooseOption('Emulator', emulator.name, new RegExp(emulator.name))
    expect(getFeature('Off')).toBeChecked()
  })

  it('keeps an imported configuration instead of replacing it with saved settings', async () => {
    emulator.name = 'Eden'
    server.definitions[1].name = 'disk_shader_cache'
    storage.setItem(settingsKey, JSON.stringify(createLastEmulatorSettings(values)))
    await prepareForm('handheld')
    await screen.findByRole('button', { name: 'Use my last settings' })
    await importConfig(async () => '[Renderer]\nuse_disk_shader_cache=true\n')
    await closeSummary('1 setting filled in')
    expect(getFeature('On')).toBeChecked()
    expect(screen.queryByRole('button', { name: 'Use my last settings' })).not.toBeInTheDocument()
  })

  it('keeps an answer when the imported file does not contain that setting', async () => {
    emulator.name = 'Eden'
    server.definitions[1].name = 'disk_shader_cache'
    await prepareForm('handheld')
    fireEvent.click(getFeature('Off'))
    expect(getFeature('Off')).toBeChecked()
    await importConfig(async () => '[Renderer]\nbackend=1\n')
    await closeSummary('0 settings filled in')
    expect(getFeature('Off')).toBeChecked()
  })

  it('asks to review only required fields that are still empty after an import', async () => {
    emulator.name = 'Eden'
    server.definitions[1].isRequired = true
    const audio = customField(13, CustomFieldType.TEXT, { label: 'Audio', isRequired: true })
    server.definitions.push({ ...audio, emulator, category: null })
    await prepareForm('handheld')
    await importConfig(async () => '[Renderer]\nbackend=1\n')
    const summary = await screen.findByRole('dialog')
    expect(within(summary).getByText('Still empty, 1')).toBeInTheDocument()

    fireEvent.click(within(summary).getByRole('button', { name: /Audio/ }))
    await waitFor(() => expect(screen.getByLabelText(/^Audio/)).toHaveFocus())
  })
})
