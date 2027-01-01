import { act, renderHook, waitFor } from '@testing-library/react'
import { type PropsWithChildren } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { useMyDevices } from '@/hooks/useMyDevices'
import { AddDevicePreferencesSchema, RemoveDevicePreferenceSchema } from '@/schemas/userPreferences'
import { createApiWrapper } from '@/test/api'
import { BrowserDevicesToAccount } from './BrowserDevicesToAccount'
import type * as Clerk from '@clerk/nextjs'

const session = vi.hoisted(() => ({
  isLoaded: true,
  isSignedIn: true,
  user: { id: 'first' } as { id: string } | null,
}))
vi.mock('@clerk/nextjs', async (importOriginal) => ({
  ...(await importOriginal<typeof Clerk>()),
  useUser: () => session,
}))

const deck = { id: '00000000-0000-4000-a000-000000000001', name: 'Valve Steam Deck' }
const odin = { id: '00000000-0000-4000-a000-000000000002', name: 'AYN Odin 2' }
const pocket = { id: '00000000-0000-4000-a000-000000000003', name: 'Retroid Pocket 5' }

const accounts = new Map<string, string[]>()
const addDevices = vi.fn<(input: unknown) => void>()
const removeDevice = vi.fn<() => Promise<void> | void>()
const readPreferences = vi.fn<() => void>()

function toPreferences() {
  const ids = accounts.get(session.user?.id ?? '') ?? []
  return [deck, odin, pocket]
    .filter(({ id }) => ids.includes(id))
    .map(({ id, name }) => {
      const [brand = '', ...model] = name.split(' ')
      return { deviceId: id, device: { id, modelName: model.join(' '), brand: { name: brand } } }
    })
}

function save(deviceIds: string[]) {
  if (session.user) accounts.set(session.user.id, deviceIds)
  return toPreferences()
}

function readIds(input: unknown) {
  return AddDevicePreferencesSchema.parse(input).deviceIds
}

function openPage(userId: string | null) {
  session.user = userId ? { id: userId } : null
  session.isSignedIn = userId !== null
  const Api = createApiWrapper({
    'userPreferences.get': () => {
      readPreferences()
      return { defaultToUserDevices: false, devicePreferences: toPreferences() }
    },
    'userPreferences.addDevices': (input) => {
      addDevices(input)
      const saved = accounts.get(session.user?.id ?? '') ?? []
      const devicePreferences = save([...new Set([...saved, ...readIds(input)])])
      return { devicePreferences, defaultToUserDevices: saved.length === 0 }
    },
    'userPreferences.removeDevice': async (input) => {
      await removeDevice()
      const { deviceId } = RemoveDevicePreferenceSchema.parse(input)
      save((accounts.get(session.user?.id ?? '') ?? []).filter((id) => id !== deviceId))
      return { success: true }
    },
  })
  return function Page(props: PropsWithChildren) {
    return (
      <Api>
        <BrowserDevicesToAccount />
        {props.children}
      </Api>
    )
  }
}

function visit(userId: string | null) {
  return renderHook(() => useMyDevices(), { wrapper: openPage(userId) })
}

function readStored(key: string): unknown {
  return JSON.parse(window.localStorage.getItem(key) ?? 'null')
}

beforeEach(() => {
  window.localStorage.clear()
  accounts.clear()
  addDevices.mockReset()
  removeDevice.mockReset()
  readPreferences.mockReset()
})

async function chooseSignedOut() {
  const page = visit(null)
  await act(() => page.result.current.add(deck))
  await act(() => page.result.current.add(pocket, pocket.id))
  page.unmount()
}

function failOnce() {
  addDevices.mockImplementationOnce(() => {
    throw new Error('Offline')
  })
}

it('adds the devices to the ones in the account and keeps the choice', async () => {
  accounts.set('first', [odin.id, deck.id])
  await chooseSignedOut()

  const { result } = visit('first')
  await waitFor(() => expect(readStored(storageKeys.reportFilters.myDevices)).toEqual([]))
  expect(result.current.devices).toEqual([odin, pocket, deck])
  expect(result.current.chosenDevice).toEqual(pocket)
  expect(accounts.get('first')).toEqual([odin.id, deck.id, pocket.id])
})

it('does not bring back a device that was removed from the account later', async () => {
  await chooseSignedOut()
  const first = visit('first')
  await waitFor(() => expect(accounts.get('first')).toEqual([deck.id, pocket.id]))
  await act(() => first.result.current.remove(pocket.id))
  first.unmount()

  const second = visit('first')
  await waitFor(() => expect(second.result.current.devices).toEqual([deck]))
  expect(addDevices).toHaveBeenCalledOnce()
})

it('keeps the lists starting with the devices', async () => {
  await chooseSignedOut()
  failOnce()
  const failed = visit('first')
  await waitFor(() => expect(addDevices).toHaveBeenCalledOnce())
  expect(failed.result.current.isStart).toBe(true)
  failed.unmount()

  const { result } = visit('first')
  await waitFor(() => expect(accounts.has('first')).toBe(true))
  await waitFor(() => expect(readStored(storageKeys.reportFilters.myDevices)).toEqual([]))
  expect(addDevices).toHaveBeenLastCalledWith({
    deviceIds: [deck.id, pocket.id],
    startsWithDevices: true,
  })
  expect(result.current.isStart).toBe(true)
})

it('keeps the devices after an error and tries again on the next visit', async () => {
  await chooseSignedOut()
  failOnce()

  const failed = visit('first')
  await waitFor(() => expect(addDevices).toHaveBeenCalledOnce())
  await waitFor(() => expect(failed.result.current.isPending).toBe(false))
  expect(failed.result.current.devices).toEqual([pocket, deck])
  expect(accounts.get('first')).toBeUndefined()
  failed.unmount()

  visit('first')
  await waitFor(() => expect(accounts.get('first')).toEqual([deck.id, pocket.id]))
})

it('never gives the devices of one account to another', async () => {
  await chooseSignedOut()
  failOnce()
  const first = visit('first')
  await waitFor(() => expect(addDevices).toHaveBeenCalledOnce())
  first.unmount()

  accounts.set('second', [odin.id])
  const second = visit('second')
  await waitFor(() => expect(second.result.current.devices).toEqual([odin]))
  expect(addDevices).toHaveBeenCalledOnce()
  expect(accounts.get('second')).toEqual([odin.id])
})

it('does not add a device that was removed after an error', async () => {
  await chooseSignedOut()
  failOnce()
  const first = visit('first')
  await waitFor(() => expect(addDevices).toHaveBeenCalledOnce())
  await act(() => first.result.current.remove(pocket.id))
  first.unmount()

  const second = visit('first')
  await waitFor(() => expect(accounts.get('first')).toEqual([deck.id]))
  expect(second.result.current.devices).toEqual([deck])
})

it.each([
  { change: 'adding the waiting ones', removed: [] },
  { change: 'removing one', removed: [deck.id, pocket.id] },
])('keeps a device another page adds to the browser while $change', async ({ removed }) => {
  function addOnAnotherPage() {
    const key = storageKeys.reportFilters.myDevices
    const waiting = z.array(z.unknown()).parse(readStored(key))
    window.localStorage.setItem(key, JSON.stringify([...waiting, odin]))
  }
  await chooseSignedOut()
  if (removed.length > 0) failOnce()
  else addDevices.mockImplementationOnce(addOnAnotherPage)
  const { result } = visit('first')
  await waitFor(() => expect(addDevices).toHaveBeenCalled())

  for (const [index, id] of removed.entries()) {
    if (index > 0) addOnAnotherPage()
    await act(() => result.current.remove(id))
  }
  await waitFor(() => expect(readStored(storageKeys.reportFilters.myDevices)).toEqual([odin]))
  expect(readStored(storageKeys.reportFilters.myDevicesAccount)).toBe('first')
})

it('does not add a waiting device again while it is being removed', async () => {
  await chooseSignedOut()
  failOnce()
  const removing = Promise.withResolvers<void>()
  removeDevice.mockReturnValueOnce(removing.promise)
  const { result } = renderHook(() => ({ list: useMyDevices(), button: useMyDevices() }), {
    wrapper: openPage('first'),
  })
  await waitFor(() => expect(addDevices).toHaveBeenCalledOnce())

  await act(async () => {
    const removed = result.current.list.remove(deck.id)
    await vi.waitFor(() => expect(removeDevice).toHaveBeenCalled())
    const added = result.current.button.add(odin)
    removing.resolve()
    await Promise.all([removed, added])
  })
  expect(accounts.get('first')).toEqual([pocket.id, odin.id])
})

it('saves the waiting devices together with the next one', async () => {
  await chooseSignedOut()
  failOnce()
  const { result } = visit('first')
  await waitFor(() => expect(addDevices).toHaveBeenCalledOnce())
  await act(() => result.current.add(odin))

  expect(accounts.get('first')).toEqual([deck.id, pocket.id, odin.id])
  expect(readStored(storageKeys.reportFilters.myDevices)).toEqual([])
  expect(result.current.chosenDevice).toEqual(pocket)
})

it('changes nothing in the account until its devices are loaded', async () => {
  accounts.set('first', [odin.id])
  await chooseSignedOut()
  readPreferences.mockImplementationOnce(() => {
    throw new Error('Offline')
  })

  const { result } = visit('first')
  await waitFor(() => expect(result.current.loadError).not.toBeNull())
  expect(result.current.devices).toEqual([pocket, deck])
  expect(addDevices).not.toHaveBeenCalled()
  expect(accounts.get('first')).toEqual([odin.id])

  act(() => result.current.reload())
  await waitFor(() => expect(accounts.get('first')).toEqual([odin.id, deck.id, pocket.id]))
})

it('saves no other device while the ones of the account are not loaded', async () => {
  accounts.set('first', [odin.id])
  window.localStorage.setItem(storageKeys.reportFilters.myDevices, JSON.stringify([deck]))
  readPreferences.mockImplementation(() => {
    throw new Error('Offline')
  })

  const { result } = visit('first')
  await waitFor(() => expect(result.current.loadError).not.toBeNull())
  await act(() => result.current.add(pocket, pocket.id))

  expect(accounts.get('first')).toEqual([odin.id])
  expect(readStored(storageKeys.reportFilters.myDevices)).toEqual([deck])
  expect(result.current.chosenDevice).toEqual(deck)
})

it('leaves the devices of another account in the browser alone', async () => {
  await chooseSignedOut()
  failOnce()
  const first = visit('first')
  await waitFor(() => expect(addDevices).toHaveBeenCalledOnce())
  first.unmount()

  const second = visit('second')
  await waitFor(() => expect(second.result.current.isPending).toBe(false))
  await act(() => second.result.current.add(odin))
  expect(accounts.get('second')).toEqual([odin.id])
  second.unmount()

  visit('first')
  await waitFor(() => expect(accounts.get('first')).toEqual([deck.id, pocket.id]))
})
