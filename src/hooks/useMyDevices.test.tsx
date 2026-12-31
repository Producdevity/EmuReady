import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { createApiWrapper } from '@/test/api'
import { useMyDevices } from './useMyDevices'
import type * as Clerk from '@clerk/nextjs'

const user = vi.hoisted(() => ({ isLoaded: true, isSignedIn: false }))
vi.mock('@clerk/nextjs', async (importOriginal) => ({
  ...(await importOriginal<typeof Clerk>()),
  useUser: () => user,
}))

const deck = { id: '00000000-0000-4000-a000-000000000001', name: 'Valve Steam Deck' }
const odin = { id: '00000000-0000-4000-a000-000000000002', name: 'AYN Odin 2' }
const pocket = { id: '00000000-0000-4000-a000-000000000003', name: 'Retroid Pocket 5' }

let accountDevices = [deck, odin]
const readPreferences = vi.fn<() => Promise<void> | void>()
const startSaving = vi.fn<() => Promise<void> | void>()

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
        return { devicePreferences: toPreferences() }
      },
      'userPreferences.update': () => ({}),
      'userPreferences.bulkUpdateDevices': async (input) => {
        await startSaving()
        const { deviceIds } = z.object({ deviceIds: z.array(z.string()) }).parse(input)
        accountDevices = [deck, odin, pocket].filter(({ id }) => deviceIds.includes(id))
        return toPreferences()
      },
    }),
  })
}

beforeEach(() => {
  window.localStorage.clear()
  user.isSignedIn = false
  accountDevices = [deck, odin]
  readPreferences.mockReset()
  startSaving.mockReset()
})

it('keeps the first device chosen when more are added', async () => {
  const { result } = renderDevices()
  expect(result.current.chosenDevice).toBeNull()

  await act(() => result.current.save([deck]))
  await act(() => result.current.save([deck, odin]))

  expect(result.current.devices).toEqual([odin, deck])
  expect(result.current.chosenDevice).toEqual(deck)
})

it('chooses the next device by name when the chosen one is removed', async () => {
  const { result } = renderDevices()
  await act(() => result.current.save([deck, pocket, odin], pocket.id))
  expect(result.current.chosenDevice).toEqual(pocket)

  await act(() => result.current.save([deck, odin]))
  expect(result.current.chosenDevice).toEqual(odin)

  await act(() => result.current.save([]))
  expect(result.current.chosenDevice).toBeNull()
})

it('shares the choice between the parts of a page', async () => {
  const [first, second] = [renderDevices(), renderDevices()]
  await act(() => first.result.current.save([deck, odin]))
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

  await act(() => result.current.save([odin, deck, pocket], pocket.id))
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
  await act(() => result.current.save([pocket], pocket.id))
  await act(async () => loading.reject(new Error('Offline')))
  await waitFor(() => expect(result.current.loadError).not.toBeNull())

  await act(() => result.current.save([pocket], pocket.id))
  await waitFor(() => expect(result.current.devices).toEqual([odin, deck]))
  expect(startSaving).not.toHaveBeenCalled()
  expect(window.localStorage.getItem(storageKeys.reportFilters.myDevices)).toBeNull()
  expect(result.current.chosenDevice).toEqual(deck)
})

it('saves no second list while one is being saved', async () => {
  user.isSignedIn = true
  const { result } = renderDevices()
  await waitFor(() => expect(result.current.devices).toEqual([odin, deck]))

  await act(async () => {
    const { save } = result.current
    await Promise.all([save([odin, deck, pocket]), save([deck])])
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

  await act(() => expect(result.current.save([deck])).rejects.toThrow('Offline'))
  await waitFor(() => expect(result.current.devices).toEqual([odin, pocket, deck]))
  expect(result.current.chosenDevice).toEqual(deck)
})

it('keeps a device chosen while the list is being saved', async () => {
  user.isSignedIn = true
  const saving = Promise.withResolvers<void>()
  startSaving.mockReturnValueOnce(saving.promise)
  const { result } = renderDevices()
  await waitFor(() => expect(result.current.chosenDevice).toEqual(odin))

  await act(async () => {
    const saved = result.current.save([deck, odin, pocket])
    result.current.chooseDevice(deck.id)
    saving.resolve()
    await saved
  })
  expect(result.current.chosenDevice).toEqual(deck)
})
