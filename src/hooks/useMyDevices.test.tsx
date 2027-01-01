import { act, renderHook, waitFor } from '@testing-library/react'
import { TRPCClientError } from '@trpc/client'
import { beforeEach, expect, it, vi } from 'vitest'
import storageKeys from '@/data/storageKeys'
import toast from '@/lib/toast'
import {
  AddDevicePreferencesSchema,
  RemoveDevicePreferenceSchema,
  UpdateUserPreferencesSchema,
} from '@/schemas/userPreferences'
import { createApiWrapper } from '@/test/api'
import { useMyDevices } from './useMyDevices'
import type * as Clerk from '@clerk/nextjs'

const user = vi.hoisted(() => ({ isLoaded: true, isSignedIn: false }))
vi.mock('@clerk/nextjs', async (importOriginal) => ({
  ...(await importOriginal<typeof Clerk>()),
  useUser: () => user,
}))
vi.mock('@/lib/toast', () => ({ default: { error: vi.fn() } }))

const deck = { id: '00000000-0000-4000-a000-000000000001', name: 'Valve Steam Deck' }
const odin = { id: '00000000-0000-4000-a000-000000000002', name: 'AYN Odin 2' }
const pocket = { id: '00000000-0000-4000-a000-000000000003', name: 'Retroid Pocket 5' }
const thor = { id: '00000000-0000-4000-a000-000000000004', name: 'AYN Thor' }

let accountDevices = [deck, odin]
let startsWithDevices = false
const readPreferences = vi.fn<() => Promise<void> | void>()
const startSaving = vi.fn<() => Promise<void> | void>()
const startSavingSettings = vi.fn<() => Promise<void> | void>()

function toPreferences() {
  return accountDevices.map(({ id, name }) => {
    const [brand = '', ...model] = name.split(' ')
    return { deviceId: id, device: { id, modelName: model.join(' '), brand: { name: brand } } }
  })
}

function renderDevices() {
  return renderHook(() => useMyDevices(), {
    wrapper: createApiWrapper({
      'userPreferences.get': async () => {
        await readPreferences()
        return { devicePreferences: toPreferences(), defaultToUserDevices: startsWithDevices }
      },
      'userPreferences.update': async (input) => {
        await startSavingSettings()
        startsWithDevices = UpdateUserPreferencesSchema.parse(input).defaultToUserDevices === true
        return {}
      },
      'userPreferences.addDevices': async (input) => {
        await startSaving()
        const { deviceIds } = AddDevicePreferencesSchema.parse(input)
        accountDevices = [deck, odin, pocket, thor].filter(
          (device) => deviceIds.includes(device.id) || accountDevices.includes(device),
        )
        return { devicePreferences: toPreferences(), defaultToUserDevices: startsWithDevices }
      },
      'userPreferences.removeDevice': async (input) => {
        await startSaving()
        const { deviceId } = RemoveDevicePreferenceSchema.parse(input)
        if (!accountDevices.some(({ id }) => id === deviceId)) {
          throw TRPCClientError.from({
            error: { code: -32004, message: 'Not in the list', data: { code: 'NOT_FOUND' } },
          })
        }
        accountDevices = accountDevices.filter(({ id }) => id !== deviceId)
        return { success: true }
      },
    }),
  })
}

beforeEach(() => {
  window.localStorage.clear()
  user.isSignedIn = false
  accountDevices = [deck, odin]
  startsWithDevices = false
  readPreferences.mockReset()
  startSaving.mockReset()
  startSavingSettings.mockReset()
  vi.mocked(toast.error).mockReset()
})

it('keeps the first device chosen when more are added', async () => {
  const { result } = renderDevices()
  expect(result.current.chosenDevice).toBeNull()

  await act(() => result.current.add(deck))
  await act(() => result.current.add(odin))

  expect(result.current.devices).toEqual([odin, deck])
  expect(result.current.chosenDevice).toEqual(deck)
})

it('keeps a device another page adds to the browser', async () => {
  const { result } = renderDevices()
  await act(() => result.current.add(deck))

  const stored = JSON.stringify([deck, pocket])
  window.localStorage.setItem(storageKeys.reportFilters.myDevices, stored)
  await act(() => result.current.add(odin))
  expect(result.current.devices).toEqual([odin, pocket, deck])
})

it('chooses the next device by name when the chosen one is removed', async () => {
  const { result } = renderDevices()
  for (const device of [deck, odin, pocket]) {
    await act(() => result.current.add(device, device.id))
  }
  expect(result.current.chosenDevice).toEqual(pocket)

  await act(() => result.current.remove(pocket.id))
  expect(result.current.chosenDevice).toEqual(odin)

  await act(() => result.current.remove(odin.id))
  await act(() => result.current.remove(deck.id))
  expect(result.current.chosenDevice).toBeNull()
})

it('shares the choice between the parts of a page', async () => {
  const [first, second] = [renderDevices(), renderDevices()]
  await act(() => first.result.current.add(odin))
  await act(() => first.result.current.add(deck))
  act(() => first.result.current.chooseDevice(deck.id))

  expect(second.result.current.chosenDevice).toEqual(deck)
})

it('keeps the choice in the browser when signed in, for devices of the account only', async () => {
  user.isSignedIn = true
  window.localStorage.setItem(storageKeys.reportFilters.chosenDevice, JSON.stringify(pocket.id))
  const { result } = renderDevices()

  await waitFor(() => expect(result.current.chosenDevice).toEqual(odin))
  act(() => result.current.chooseDevice(deck.id))
  expect(result.current.chosenDevice).toEqual(deck)
  expect(window.localStorage.getItem(storageKeys.reportFilters.chosenDevice)).toBe(
    JSON.stringify(deck.id),
  )

  await act(() => result.current.add(pocket, pocket.id))
  await waitFor(() => expect(result.current.chosenDevice).toEqual(pocket))
  expect(window.localStorage.getItem(storageKeys.reportFilters.myDevices)).toBeNull()
})

it('saves nothing until the devices of the account are loaded', async () => {
  user.isSignedIn = true
  window.localStorage.setItem(storageKeys.reportFilters.chosenDevice, JSON.stringify(deck.id))
  const loading = Promise.withResolvers<void>()
  readPreferences.mockReturnValueOnce(loading.promise)
  const { result } = renderDevices()

  expect(result.current.isPending).toBe(true)
  await act(() => result.current.add(pocket, pocket.id))
  await act(async () => loading.reject(new Error('Offline')))
  await waitFor(() => expect(result.current.loadError).not.toBeNull())

  await act(() => result.current.add(pocket, pocket.id))
  await waitFor(() => expect(result.current.devices).toEqual([odin, deck]))
  expect(startSaving).not.toHaveBeenCalled()
  expect(window.localStorage.getItem(storageKeys.reportFilters.myDevices)).toBeNull()
  expect(result.current.chosenDevice).toEqual(deck)
})

it('saves nothing else while a device is being saved', async () => {
  user.isSignedIn = true
  const { result } = renderDevices()
  await waitFor(() => expect(result.current.devices).toEqual([odin, deck]))

  await act(async () => {
    const { add, remove } = result.current
    await Promise.all([add(pocket), remove(odin.id)])
  })
  expect(startSaving).toHaveBeenCalledOnce()
  await waitFor(() => expect(result.current.devices).toEqual([odin, pocket, deck]))
})

it('loads the list again after an error and keeps the choice', async () => {
  user.isSignedIn = true
  window.localStorage.setItem(storageKeys.reportFilters.chosenDevice, JSON.stringify(deck.id))
  startSaving.mockImplementationOnce(() => {
    accountDevices = [deck, odin, pocket]
    throw new Error('Offline')
  })
  const { result } = renderDevices()
  await waitFor(() => expect(result.current.chosenDevice).toEqual(deck))

  await act(() => expect(result.current.remove(odin.id)).rejects.toThrow('Offline'))
  await waitFor(() => expect(result.current.devices).toEqual([odin, pocket, deck]))
  expect(result.current.chosenDevice).toEqual(deck)
  expect(toast.error).toHaveBeenCalledExactlyOnceWith('Offline')
})

it('keeps a device chosen while the list is being saved', async () => {
  user.isSignedIn = true
  const saving = Promise.withResolvers<void>()
  startSaving.mockReturnValueOnce(saving.promise)
  const { result } = renderDevices()
  await waitFor(() => expect(result.current.chosenDevice).toEqual(odin))

  await act(async () => {
    const saved = result.current.add(pocket)
    result.current.chooseDevice(deck.id)
    saving.resolve()
    await saved
  })
  expect(result.current.chosenDevice).toEqual(deck)
})

it('keeps a start setting changed while a device is being saved', async () => {
  user.isSignedIn = true
  startsWithDevices = true
  const savingSettings = Promise.withResolvers<void>()
  startSavingSettings.mockReturnValueOnce(savingSettings.promise)
  const { result } = renderDevices()
  await waitFor(() => expect(result.current.isStart).toBe(true))

  await act(async () => {
    const saved = result.current.add(pocket)
    result.current.setIsStart(false)
    await saved
  })
  await waitFor(() => expect(readPreferences).toHaveBeenCalledTimes(2))
  await act(async () => savingSettings.resolve())
  await waitFor(() => expect(result.current.isStart).toBe(false))
})

it.each([
  { change: 'adds', expected: [odin, thor, pocket, deck] },
  { change: 'removes', expected: [thor, deck] },
])('keeps a device added elsewhere when an open page $change one', async (testCase) => {
  user.isSignedIn = true
  const { result } = renderDevices()
  await waitFor(() => expect(result.current.devices).toEqual([odin, deck]))

  accountDevices = [...accountDevices, thor]
  await act(() =>
    testCase.change === 'adds' ? result.current.add(pocket) : result.current.remove(odin.id),
  )
  await waitFor(() => expect(result.current.devices).toEqual(testCase.expected))
  expect(accountDevices).toHaveLength(testCase.expected.length)
})

it('takes a device that was already removed elsewhere off the page', async () => {
  user.isSignedIn = true
  const { result } = renderDevices()
  await waitFor(() => expect(result.current.devices).toEqual([odin, deck]))

  accountDevices = [deck]
  await act(() => result.current.remove(odin.id))
  expect(result.current.devices).toEqual([deck])
  expect(result.current.chosenDevice).toEqual(deck)
  expect(toast.error).not.toHaveBeenCalled()
})
