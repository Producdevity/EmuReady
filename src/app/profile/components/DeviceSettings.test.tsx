import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import toast from '@/lib/toast'
import {
  AddDevicePreferencesSchema,
  RemoveDevicePreferenceSchema,
  SocPreferenceSchema,
} from '@/schemas/userPreferences'
import { createApiWrapper } from '@/test/api'
import { type RouterOutput } from '@/types/trpc'
import { DeviceSettings } from './DeviceSettings'

type Preferences = RouterOutput['userPreferences']['get']

vi.mock('@/lib/toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))

const createdAt = new Date('2026-01-01T00:00:00Z')
const brand = { id: 'brand', name: 'AYN', createdAt }
const odinId = '00000000-0000-4000-a000-000000000001'
const thorId = '00000000-0000-4000-a000-000000000002'
const snapdragonId = '00000000-0000-4000-a000-000000000003'
const dimensityId = '00000000-0000-4000-a000-000000000004'
const devices = [
  { id: odinId, modelName: 'Odin' },
  { id: thorId, modelName: 'Thor' },
].map(({ id, modelName }) => ({
  id,
  brandId: brand.id,
  modelName,
  socId: null,
  brand,
  soc: null,
}))
const socs = [
  { id: snapdragonId, name: 'Snapdragon 8', manufacturer: 'Qualcomm' },
  { id: dimensityId, name: 'Dimensity 8300', manufacturer: 'MediaTek' },
].map((soc) => ({
  ...soc,
  architecture: null,
  processNode: null,
  cpuCores: null,
  gpuModel: null,
  createdAt,
}))

const unsaved: Preferences = {
  id: 'user-1',
  bio: null,
  defaultToUserDevices: false,
  defaultToUserSocs: false,
  showNsfw: false,
  profilePublic: true,
  showActivityInFeed: true,
  showVotingActivity: true,
  allowFollows: true,
  allowFriendRequests: true,
  followersVisible: true,
  followingVisible: true,
  bookmarksVisible: true,
  followedGamesVisible: true,
  devicePreferences: [],
  socPreferences: [],
}

let saved: Preferences
let isReloadBroken: boolean
const addDevices = vi.fn<(input: unknown) => Promise<unknown>>()
const removeDevice = vi.fn<(input: unknown) => unknown>()
const addSoc = vi.fn<(input: unknown) => unknown>()
const removeSoc = vi.fn<(input: unknown) => unknown>()
const saveSettings = vi.fn()

function storeDevices(deviceIds: string[]) {
  const devicePreferences = devices
    .filter((device) => deviceIds.includes(device.id))
    .map((device) => ({
      id: `saved-${device.id}`,
      userId: 'user-1',
      deviceId: device.id,
      createdAt,
      device,
    }))
  saved = { ...saved, devicePreferences }
  return devicePreferences
}

function savedIds() {
  return saved.devicePreferences.map(({ deviceId }) => deviceId)
}

async function storeAdded(input: unknown) {
  const { deviceIds } = AddDevicePreferencesSchema.parse(input)
  const devicePreferences = storeDevices([...savedIds(), ...deviceIds])
  return { devicePreferences, defaultToUserDevices: saved.defaultToUserDevices }
}

function storeRemoved(input: unknown) {
  const { deviceId } = RemoveDevicePreferenceSchema.parse(input)
  storeDevices(savedIds().filter((id) => id !== deviceId))
  return { success: true }
}

function storeSocs(socIds: string[]) {
  const socPreferences = socs
    .filter((soc) => socIds.includes(soc.id))
    .map((soc) => ({
      id: `saved-${soc.id}`,
      userId: 'user-1',
      socId: soc.id,
      createdAt,
      updatedAt: createdAt,
      soc,
    }))
  saved = { ...saved, socPreferences }
  return socPreferences
}

function savedSocIds() {
  return saved.socPreferences.map(({ socId }) => socId)
}

function storeAddedSoc(input: unknown) {
  return storeSocs([...savedSocIds(), SocPreferenceSchema.parse(input).socId])
}

function storeRemovedSoc(input: unknown) {
  const { socId } = SocPreferenceSchema.parse(input)
  return storeSocs(savedSocIds().filter((id) => id !== socId))
}

async function renderSettings() {
  let isFirstLoad = true
  render(<DeviceSettings />, {
    wrapper: createApiWrapper({
      'userPreferences.get': () => {
        if (isReloadBroken && !isFirstLoad) throw new Error('Unavailable')
        isFirstLoad = false
        return saved
      },
      'userPreferences.update': saveSettings,
      'userPreferences.addDevices': addDevices,
      'userPreferences.removeDevice': removeDevice,
      'userPreferences.addSoc': addSoc,
      'userPreferences.removeSoc': removeSoc,
      'devices.options': () => ({ devices, hasMore: false }),
      'socs.options': () => ({ socs, hasMore: false }),
    }),
  })
  await screen.findByRole('heading', { name: 'Your devices' })
}

async function add(button: string, option: RegExp) {
  const trigger = screen.getByRole('button', { name: button })
  fireEvent.click(trigger)
  fireEvent.click(await screen.findByRole('option', { name: option }))
  await waitFor(() => expect(trigger).toHaveFocus())
}

function remove(name: string) {
  fireEvent.click(screen.getByRole('button', { name: `Remove ${name}` }))
}

function shownNames() {
  return screen
    .queryAllByRole('button', { name: /^Remove / })
    .map((button) => button.getAttribute('aria-label')?.replace('Remove ', ''))
}

beforeEach(() => {
  saved = unsaved
  isReloadBroken = false
  addDevices.mockReset().mockImplementation(storeAdded)
  removeDevice.mockReset().mockImplementation(storeRemoved)
  addSoc.mockReset().mockImplementation(storeAddedSoc)
  removeSoc.mockReset().mockImplementation(storeRemovedSoc)
  saveSettings.mockReset().mockReturnValue({})
})

describe('devices and chips', () => {
  it('shows a later choice at once and saves one after the other', async () => {
    const first = Promise.withResolvers<void>()
    addDevices.mockImplementationOnce(async (input) => {
      await first.promise
      return storeAdded(input)
    })
    await renderSettings()

    await add('Add device', /Odin/)
    await waitFor(() => expect(addDevices).toHaveBeenCalledTimes(1))
    await add('Add device', /Thor/)
    expect(shownNames()).toEqual(['AYN Odin', 'AYN Thor'])
    await add('Add chip', /Snapdragon/)
    expect(addDevices).toHaveBeenCalledTimes(1)
    expect(addSoc).not.toHaveBeenCalled()

    await act(async () => first.resolve())
    await waitFor(() => expect(addSoc).toHaveBeenCalledWith({ socId: snapdragonId }))
    expect(savedIds()).toEqual([odinId, thorId])
    await waitFor(() => expect(saved.socPreferences).toHaveLength(1))
    expect(shownNames()).toEqual(['AYN Odin', 'AYN Thor', 'Qualcomm Snapdragon 8'])
  })

  it('goes back to the saved list when the last save fails', async () => {
    addDevices.mockRejectedValue(new Error('Save failed'))
    await renderSettings()
    await add('Add device', /Odin/)
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Save failed'))
    await waitFor(() => expect(shownNames()).toEqual([]))
    expect(screen.getByText('No devices added')).toBeInTheDocument()
  })

  it.each([
    { outcome: 'is saved', expected: ['AYN Odin'] },
    { outcome: 'fails', expected: [] },
  ])('keeps the last choice until an older one $outcome', async ({ outcome, expected }) => {
    const older = Promise.withResolvers<void>()
    addDevices.mockImplementationOnce(async (input) => {
      await older.promise
      return storeAdded(input)
    })
    await renderSettings()
    await add('Add device', /Odin/)
    await waitFor(() => expect(addDevices).toHaveBeenCalledTimes(1))
    await add('Add device', /Thor/)
    remove('AYN Thor')
    expect(shownNames()).toEqual(['AYN Odin'])
    expect(removeDevice).not.toHaveBeenCalled()

    await act(async () => {
      if (outcome === 'fails') older.reject(new Error('Older save failed'))
      else older.resolve()
    })
    await waitFor(() => expect(removeDevice).toHaveBeenCalledWith({ deviceId: thorId }))
    await waitFor(() => expect(shownNames()).toEqual(expected))
    expect(savedIds()).toHaveLength(expected.length)
  })

  it.each([
    { change: 'adds', before: [], expected: ['AYN Odin', 'AYN Thor'] },
    { change: 'removes', before: [odinId], expected: ['AYN Thor'] },
  ])('keeps a device added elsewhere when an open page $change one', async (testCase) => {
    storeDevices(testCase.before)
    await renderSettings()
    storeDevices([...testCase.before, thorId])

    if (testCase.change === 'adds') await add('Add device', /Odin/)
    else remove('AYN Odin')
    await waitFor(() => expect(shownNames()).toEqual(testCase.expected))
    expect(savedIds()).toHaveLength(testCase.expected.length)
  })

  it.each([
    { change: 'adds', before: [], expected: ['Qualcomm Snapdragon 8', 'MediaTek Dimensity 8300'] },
    { change: 'removes', before: [snapdragonId], expected: ['MediaTek Dimensity 8300'] },
  ])('keeps a chip added elsewhere when an open page $change one', async (testCase) => {
    storeSocs(testCase.before)
    await renderSettings()
    storeSocs([...testCase.before, dimensityId])

    if (testCase.change === 'adds') await add('Add chip', /Snapdragon/)
    else remove('Qualcomm Snapdragon 8')
    await waitFor(() => expect(shownNames()).toEqual(testCase.expected))
    expect(savedSocIds()).toHaveLength(testCase.expected.length)
  })

  it('goes back to the saved chips when one cannot be removed', async () => {
    storeSocs([snapdragonId])
    removeSoc.mockImplementation(() => {
      throw new Error('Save failed')
    })
    await renderSettings()
    remove('Qualcomm Snapdragon 8')
    expect(shownNames()).toEqual([])
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Save failed'))
    await waitFor(() => expect(shownNames()).toEqual(['Qualcomm Snapdragon 8']))
  })

  it.each([
    { button: 'Add device', option: /Odin/, name: 'AYN Odin' },
    { button: 'Add chip', option: /Snapdragon/, name: 'Qualcomm Snapdragon 8' },
  ])('keeps what $button saved when the settings cannot be loaded again', async (testCase) => {
    isReloadBroken = true
    await renderSettings()
    await add(testCase.button, testCase.option)
    await waitFor(() =>
      expect([...saved.devicePreferences, ...saved.socPreferences]).toHaveLength(1),
    )
    await act(async () => {})
    expect(shownNames()).toEqual([testCase.name])
    expect(toast.error).not.toHaveBeenCalled()
  })
})

it('puts a switch back when it could not be saved', async () => {
  saveSettings.mockImplementation(() => {
    throw new Error('Save failed')
  })
  await renderSettings()
  const adult = screen.getByRole('switch', { name: 'Show adult content' })
  fireEvent.click(adult)
  expect(adult).toBeChecked()
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Save failed'))
  expect(saveSettings).toHaveBeenCalledWith({ showNsfw: true })
  expect(adult).not.toBeChecked()
})
