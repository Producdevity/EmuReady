import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import toast from '@/lib/toast'
import {
  BulkUpdateDevicePreferencesSchema,
  BulkUpdateSocPreferencesSchema,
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
const socId = '00000000-0000-4000-a000-000000000003'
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
const soc = {
  id: socId,
  name: 'Snapdragon 8',
  manufacturer: 'Qualcomm',
  architecture: null,
  processNode: null,
  cpuCores: null,
  gpuModel: null,
  createdAt,
}

const unsaved: Preferences = {
  id: 'user-1',
  bio: null,
  defaultToUserDevices: false,
  defaultToUserSocs: false,
  showNsfw: false,
  lastUsedDeviceId: null,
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
const saveDevices = vi.fn<(input: unknown) => Promise<unknown>>()
const saveSocs = vi.fn<(input: unknown) => Promise<unknown>>()
const saveSettings = vi.fn()

async function storeDevices(input: unknown) {
  const { deviceIds } = BulkUpdateDevicePreferencesSchema.parse(input)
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

async function storeSocs(input: unknown) {
  const { socIds } = BulkUpdateSocPreferencesSchema.parse(input)
  const socPreferences = socIds.map((id) => ({
    id: `saved-${id}`,
    userId: 'user-1',
    socId: id,
    createdAt,
    updatedAt: createdAt,
    soc,
  }))
  saved = { ...saved, socPreferences }
  return socPreferences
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
      'userPreferences.bulkUpdateDevices': saveDevices,
      'userPreferences.bulkUpdateSocs': saveSocs,
      'devices.options': () => ({ devices, hasMore: false }),
      'socs.options': () => ({ socs: [soc], hasMore: false }),
    }),
  })
  await screen.findByRole('heading', { name: 'My devices' })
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
  saveDevices.mockReset().mockImplementation(storeDevices)
  saveSocs.mockReset().mockImplementation(storeSocs)
  saveSettings.mockReset().mockReturnValue({})
})

describe('devices and chips', () => {
  it('shows a later choice at once and saves one after the other', async () => {
    const first = Promise.withResolvers<void>()
    saveDevices.mockImplementationOnce(async (input) => {
      await first.promise
      return storeDevices(input)
    })
    await renderSettings()

    await add('Add device', /Odin/)
    await waitFor(() => expect(saveDevices).toHaveBeenCalledTimes(1))
    await add('Add device', /Thor/)
    expect(shownNames()).toEqual(['AYN Odin', 'AYN Thor'])
    await add('Add chip', /Snapdragon/)
    expect(saveDevices).toHaveBeenCalledTimes(1)
    expect(saveSocs).not.toHaveBeenCalled()

    await act(async () => first.resolve())
    await waitFor(() => expect(saveSocs).toHaveBeenCalledWith({ socIds: [socId] }))
    expect(saveDevices).toHaveBeenLastCalledWith({ deviceIds: [odinId, thorId] })
    await waitFor(() => expect(saved.socPreferences).toHaveLength(1))
    expect(shownNames()).toEqual(['AYN Odin', 'AYN Thor', 'Qualcomm Snapdragon 8'])
  })

  it('goes back to the saved list when the last save fails', async () => {
    saveDevices.mockRejectedValue(new Error('Save failed'))
    await renderSettings()
    await add('Add device', /Odin/)
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Save failed'))
    await waitFor(() => expect(shownNames()).toEqual([]))
    expect(screen.getByText('No devices added')).toBeInTheDocument()
  })

  it.each(['is saved', 'fails'])(
    'keeps the last list when an older one with the same devices %s',
    async (outcome) => {
      const gates = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
      for (const gate of gates) {
        saveDevices.mockImplementationOnce(async (input) => {
          await gate.promise
          return storeDevices(input)
        })
      }
      await renderSettings()
      await add('Add device', /Odin/)
      await waitFor(() => expect(saveDevices).toHaveBeenCalledTimes(1))
      await add('Add device', /Thor/)
      remove('AYN Thor')

      await act(async () => {
        if (outcome === 'fails') gates[0].reject(new Error('Older save failed'))
        else gates[0].resolve()
      })
      await waitFor(() => expect(saveDevices).toHaveBeenCalledTimes(2))
      await act(async () => gates[1].resolve())
      await waitFor(() => expect(saveDevices).toHaveBeenCalledTimes(3))
      expect(shownNames()).toEqual(['AYN Odin'])
      await waitFor(() => expect(saved.devicePreferences).toHaveLength(1))
      expect(shownNames()).toEqual(['AYN Odin'])
    },
  )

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
