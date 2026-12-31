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

  await act(() => result.current.add(deck))
  await act(() => result.current.add(odin))

  expect(result.current.devices).toEqual([odin, deck])
  expect(result.current.chosenDevice).toEqual(deck)
})

it('chooses the next device by name when the chosen one is removed', async () => {
  const { result } = renderDevices()
  await act(() => result.current.add(deck))
  await act(() => result.current.add(odin))
  await act(() => result.current.add(pocket, { isChosen: true }))
  expect(result.current.chosenDevice).toEqual(pocket)

  await act(() => result.current.remove(pocket))
  expect(result.current.chosenDevice).toEqual(odin)

  await act(() => result.current.remove(odin))
  await act(() => result.current.remove(deck))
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

  await act(() => result.current.add(pocket, { isChosen: true }))
  await waitFor(() => expect(result.current.chosenDevice).toEqual(pocket))
  expect(window.localStorage.getItem(storageKeys.reportFilters.myDevices)).toBeNull()
})

it('changes nothing until the devices of the account are loaded', async () => {
  user.isSignedIn = true
  window.localStorage.setItem(storageKeys.reportFilters.chosenDevice, JSON.stringify(deck.id))
  const loading = Promise.withResolvers<void>()
  readPreferences.mockReturnValueOnce(loading.promise)
  const { result } = renderDevices()
  const tryBoth = () =>
    act(async () => {
      await expect(result.current.add(pocket, { isChosen: true })).rejects.toThrow()
      await expect(result.current.remove(odin)).rejects.toThrow()
    })

  expect(result.current.isPending).toBe(true)
  await tryBoth()
  await act(async () => loading.reject(new Error('Offline')))
  await waitFor(() => expect(result.current.loadError).not.toBeNull())
  await tryBoth()
  expect(startSaving).not.toHaveBeenCalled()
  expect(window.localStorage.getItem(storageKeys.reportFilters.myDevices)).toBeNull()

  act(() => result.current.reload())
  await waitFor(() => expect(result.current.devices).toEqual([odin, deck]))
  expect(result.current.chosenDevice).toEqual(deck)
})

it('makes quick changes one after the other', async () => {
  user.isSignedIn = true
  accountDevices = [deck]
  const { result } = renderDevices()
  await waitFor(() => expect(result.current.devices).toEqual([deck]))

  await act(() =>
    Promise.all([
      result.current.add(odin),
      result.current.add(pocket),
      result.current.remove(deck),
    ]),
  )
  expect(accountDevices).toEqual([odin, pocket])
  await waitFor(() => expect(result.current.devices).toEqual([odin, pocket]))
})

it('keeps a device that was added to the account somewhere else', async () => {
  user.isSignedIn = true
  accountDevices = [deck]
  const { result } = renderDevices()
  await waitFor(() => expect(result.current.devices).toEqual([deck]))

  accountDevices = [deck, odin]
  await act(() => result.current.add(pocket))
  expect(accountDevices).toEqual([deck, odin, pocket])
})

it('keeps a device chosen while another one is being added', async () => {
  user.isSignedIn = true
  const saving = Promise.withResolvers<void>()
  startSaving.mockReturnValueOnce(saving.promise)
  const { result } = renderDevices()
  await waitFor(() => expect(result.current.chosenDevice).toEqual(odin))

  await act(async () => {
    const added = result.current.add(pocket, { isChosen: true })
    result.current.chooseDevice(deck.id)
    saving.resolve()
    await added
  })
  await waitFor(() => expect(result.current.devices).toContainEqual(pocket))
  expect(result.current.chosenDevice).toEqual(deck)
})

it('goes back to the chosen device when another one could not be added', async () => {
  user.isSignedIn = true
  window.localStorage.setItem(storageKeys.reportFilters.chosenDevice, JSON.stringify(deck.id))
  startSaving.mockRejectedValueOnce(new Error('Offline'))
  const { result } = renderDevices()
  await waitFor(() => expect(result.current.chosenDevice).toEqual(deck))

  await act(() => expect(result.current.add(pocket, { isChosen: true })).rejects.toThrow('Offline'))
  expect(result.current.chosenDevice).toEqual(deck)
})
