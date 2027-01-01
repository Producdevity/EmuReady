import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type PropsWithChildren } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { AddDevicePreferencesSchema, RemoveDevicePreferenceSchema } from '@/schemas/userPreferences'
import { createApiWrapper } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { HomeGames } from './components/HomeGames'
import { HomeNewestReports } from './components/HomeNewestReports'
import { HomeRatings } from './components/HomeRatings'
import { HomeStart } from './components/HomeStart'
import type * as Clerk from '@clerk/nextjs'

const user = vi.hoisted(() => ({ isLoaded: true, isSignedIn: false }))
const replace = vi.hoisted(() => vi.fn<(href: string) => void>())

vi.mock('next/navigation', async () => ({
  ...(await import('@/test/navigation')),
  useRouter: () => ({ replace }),
}))
vi.mock('@clerk/nextjs', async (importOriginal) => ({
  ...(await importOriginal<typeof Clerk>()),
  useUser: () => user,
}))

const odin = {
  id: '00000000-0000-4000-a000-000000000001',
  modelName: 'Odin 2',
  brand: { id: 'ayn', name: 'AYN' },
  soc: null,
}
const deck = { ...odin, id: '00000000-0000-4000-a000-000000000002', modelName: 'Thor' }

const celeste = {
  game: {
    id: 'celeste',
    title: 'Celeste',
    imageUrl: null,
    boxartUrl: null,
    bannerUrl: null,
    system: { id: 'switch', name: 'Nintendo Switch', key: null },
  },
  rating: { rank: 1, label: 'Perfect' },
  reportCount: 65,
}

const report = {
  id: 'report',
  createdAt: new Date(2024, 0, 11),
  game: { title: 'Hades', imageUrl: null, system: { name: 'Nintendo Switch', id: 'switch' } },
  device: deck,
  emulator: { name: 'Eden', id: 'eden' },
  performance: { id: 1, label: 'Perfect', rank: 1 },
  author: null,
  successRate: 1,
  voteCount: 0,
  _count: { comments: 0 },
}

const readGames = vi.fn<(input: unknown) => unknown>()
let ownDevices = [odin]
const readPreferences = vi.fn<() => Promise<void> | void>()
const addDevices = vi.fn<(input: unknown) => unknown>()
const removeDevice = vi.fn<(input: unknown) => unknown>()
const readReports = vi.fn<(input: unknown) => unknown>()
const readRatings = vi.fn<(input: unknown) => unknown>()

const idOf = (input: unknown) => z.object({ id: z.string() }).parse(input).id

function toPreferences() {
  return ownDevices.map((device) => ({ deviceId: device.id, device }))
}

function renderHome(path = '/') {
  window.history.replaceState(null, '', path)
  const ApiWrapper = createApiWrapper({
    'reportRatings.counts': readRatings,
    'reportRatings.wellRatedGames': readGames,
    'listings.statistics': () => ({
      listings: 19723,
      pcListings: 1474,
      games: 900,
      emulators: 53,
      devices: 866,
    }),
    'devices.trendingSummary': () => ({
      allTime: [deck, odin].map((device) => ({
        id: device.id,
        brandName: device.brand.name,
        modelName: device.modelName,
        socName: 'Snapdragon 8 Gen 2',
        recentListingCount: 1658,
      })),
      thisMonth: [],
      thisWeek: [],
    }),
    'devices.byId': (input) => [odin, deck].find(({ id }) => id === idOf(input)),
    'devices.getByIds': () => [odin, deck],
    'reportBrowse.options': () =>
      [odin, deck].map((device) => ({
        id: device.id,
        name: `AYN ${device.modelName}`,
        detail: null,
        group: 'AYN',
        ratings: [1],
      })),
    'reports.featured': () => [],
    'listings.get': readReports,
    'userPreferences.get': async () => {
      await readPreferences()
      return { devicePreferences: toPreferences() }
    },
    'userPreferences.addDevices': addDevices,
    'userPreferences.removeDevice': removeDevice,
  })
  return render(
    <>
      <HomeStart />
      <HomeRatings />
      <HomeGames />
      <HomeNewestReports />
    </>,
    {
      wrapper: (props: PropsWithChildren) => (
        <UrlProvider>
          <ApiWrapper>{props.children}</ApiWrapper>
        </UrlProvider>
      ),
    },
  )
}

beforeEach(() => {
  window.localStorage.clear()
  user.isSignedIn = false
  replace.mockReset()
  readRatings.mockReset().mockReturnValue([
    { rank: 1, label: 'Perfect', count: 2, newestAt: new Date(2024, 0, 11) },
    { rank: 2, label: 'Great', count: 1, newestAt: new Date(2023, 5, 2) },
    { rank: 3, label: 'Playable', count: 2, newestAt: new Date(2022, 1, 3) },
  ])
  readGames
    .mockReset()
    .mockReturnValue({ scope: 'device', hardwareName: 'AYN Thor', games: [celeste] })
  readReports.mockReset().mockReturnValue({ listings: [report] })
  ownDevices = [odin]
  readPreferences.mockReset()
  addDevices.mockReset().mockImplementation((input) => {
    const { deviceIds } = AddDevicePreferencesSchema.parse(input)
    ownDevices = [odin, deck].filter(
      (device) => deviceIds.includes(device.id) || ownDevices.includes(device),
    )
    return { devicePreferences: toPreferences(), defaultToUserDevices: true }
  })
  removeDevice.mockReset().mockImplementation((input) => {
    const { deviceId } = RemoveDevicePreferenceSchema.parse(input)
    ownDevices = ownDevices.filter(({ id }) => id !== deviceId)
    return { success: true }
  })
})

it('lets a new visitor choose a device and answers for all devices until then', async () => {
  readGames.mockReturnValue({ scope: 'all', hardwareName: null, games: [celeste] })
  renderHome()

  expect(
    await screen.findByRole('heading', { level: 1, name: 'Check if a game runs on your device' }),
  ).toBeVisible()
  expect(await screen.findByText(/of 5 reports are Great or better/)).toHaveTextContent('3')
  expect(
    await screen.findByRole('heading', { name: 'Games that run well on most devices' }),
  ).toBeVisible()
  expect(screen.getByRole('link', { name: /Celeste/ })).toHaveTextContent('Perfect, 65 reports')

  expect(screen.getByRole('link', { name: 'View PC Reports' })).toHaveAttribute(
    'href',
    '/pc-listings',
  )
})

it('adds the pressed device and shows it', async () => {
  renderHome()
  await userEvent.click(await screen.findByRole('button', { name: /AYN Thor/ }))

  const title = await screen.findByRole('heading', { level: 1, name: 'AYN Thor' })
  await waitFor(() => expect(within(title).getByRole('button')).toHaveFocus())
  expect(window.localStorage.getItem(storageKeys.reportFilters.myDevices)).toBe(
    JSON.stringify([{ id: deck.id, name: 'AYN Thor' }]),
  )
  expect(replace).not.toHaveBeenCalled()
})

it('lets a visitor tick several devices in one go', async () => {
  renderHome()
  await userEvent.click(await screen.findByRole('button', { name: 'Choose another device' }))

  const dialog = await screen.findByRole('dialog', { name: 'Your devices' })
  await userEvent.click(await within(dialog).findByRole('checkbox', { name: /Thor/ }))
  await userEvent.click(within(dialog).getByRole('checkbox', { name: /Odin 2/ }))
  await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }))

  const title = await screen.findByRole('heading', { level: 1, name: 'AYN Thor' })
  expect(within(title).getByRole('button')).toHaveFocus()
})

it('starts with the device saved in the profile', async () => {
  user.isSignedIn = true
  renderHome()

  expect(await screen.findByRole('heading', { level: 1, name: 'AYN Odin 2' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'View games' })).toHaveAttribute(
    'href',
    `/games?deviceIds=${odin.id}`,
  )
  expect(readRatings).toHaveBeenLastCalledWith({ deviceId: odin.id })
  expect(readRatings).not.toHaveBeenCalledWith({})
  expect(await screen.findByRole('region', { name: 'New reports for your device' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'View reports for your device' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'View all PC Reports' })).toBeVisible()
})

it('switches between the own devices and remembers the choice', async () => {
  user.isSignedIn = true
  ownDevices = [odin, deck]
  renderHome()

  await userEvent.click(await screen.findByRole('button', { name: 'AYN Odin 2' }))
  expect(await screen.findByRole('option', { name: 'AYN Odin 2', selected: true })).toBeVisible()
  await userEvent.click(screen.getByRole('option', { name: 'AYN Thor' }))

  expect(await screen.findByRole('heading', { level: 1, name: 'AYN Thor' })).toBeVisible()
  expect(window.localStorage.getItem(storageKeys.reportFilters.chosenDevice)).toBe(
    JSON.stringify(deck.id),
  )
})

it('returns to the page for visitors when the last device is removed', async () => {
  window.localStorage.setItem(
    storageKeys.reportFilters.myDevices,
    JSON.stringify([{ id: deck.id, name: 'AYN Thor' }]),
  )
  renderHome()

  await userEvent.click(await screen.findByRole('button', { name: 'AYN Thor' }))
  await screen.findByRole('listbox', { name: 'Your device' })
  await userEvent.tab()
  expect(screen.getByRole('button', { name: 'Edit your devices' })).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  const dialog = await screen.findByRole('dialog', { name: 'Your devices' })
  await userEvent.click(await within(dialog).findByRole('checkbox', { name: /Thor/ }))
  await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }))

  expect(await screen.findByRole('heading', { name: 'Choose your device' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Choose another device' })).toHaveFocus()
})

it('shows the device in the address without adding it', async () => {
  user.isSignedIn = true
  renderHome(`/?deviceId=${deck.id}`)

  await userEvent.click(await screen.findByRole('button', { name: 'AYN Thor' }))
  expect(await screen.findByRole('region', { name: 'New reports on AYN Thor' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'View reports on AYN Thor' })).toBeVisible()
  expect(window.localStorage.getItem(storageKeys.reportFilters.chosenDevice)).toBeNull()

  await userEvent.click(await screen.findByRole('option', { name: 'AYN Odin 2' }))
  expect(replace).toHaveBeenCalledWith('/', { scroll: false })
})

it('shows the page for visitors when the address asks for all devices', async () => {
  user.isSignedIn = true
  renderHome('/?deviceId=all')

  expect(await screen.findByRole('heading', { name: 'Choose your device' })).toBeVisible()
})

it('keeps the way to PC Reports when the device has no reports', async () => {
  readReports.mockReturnValue({ listings: [] })
  user.isSignedIn = true
  renderHome()

  await screen.findByRole('heading', { level: 1, name: 'AYN Odin 2' })
  expect(await screen.findByRole('region', { name: 'Newest reports' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'View all PC Reports' })).toBeVisible()
})

it('keeps the empty board when a device has no reports', async () => {
  readRatings.mockReturnValue([{ rank: 1, label: 'Perfect', count: 0 }])
  renderHome(`/?deviceId=${deck.id}`)

  expect(await screen.findByText('No reports for this device yet.')).toBeVisible()
  expect(screen.getByRole('figure')).toBeVisible()
})

it('offers to load the devices of the account again and saves nothing until then', async () => {
  const pointer = userEvent.setup()
  user.isSignedIn = true
  readPreferences.mockRejectedValueOnce(new Error('Offline'))
  renderHome()

  expect(await screen.findByText('Your devices could not be loaded')).toBeVisible()
  expect(screen.queryByRole('button', { name: /Thor/ })).toBeNull()
  expect(screen.getByRole('link', { name: 'View PC Reports' })).toBeVisible()

  await pointer.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('heading', { level: 1, name: 'AYN Odin 2' })).toBeVisible()
  expect(addDevices).not.toHaveBeenCalled()
})

it('adds no device until the ones of the account are loaded', async () => {
  const pointer = userEvent.setup()
  const loading = Promise.withResolvers<void>()
  user.isSignedIn = true
  readPreferences.mockReturnValue(loading.promise)
  renderHome('/?deviceId=all')

  const tile = await screen.findByRole('button', { name: /Thor/ })
  await pointer.click(tile)
  expect(tile).toBeDisabled()
  await act(async () => loading.reject(new Error('Offline')))

  expect(addDevices).not.toHaveBeenCalled()
  expect(await screen.findByText('Your devices could not be loaded')).toBeVisible()
})

it('keeps the devices of the account when the window was opened before they were loaded', async () => {
  const pointer = userEvent.setup()
  const loading = Promise.withResolvers<void>()
  user.isSignedIn = true
  readPreferences.mockReturnValue(loading.promise)
  renderHome(`/?deviceId=${deck.id}`)

  const title = await screen.findByRole('heading', { level: 1, name: 'AYN Thor' })
  await pointer.click(within(title).getByRole('button'))
  const dialog = await screen.findByRole('dialog', { name: 'Your devices' })
  await act(async () => loading.resolve())

  await pointer.click(await within(dialog).findByRole('checkbox', { name: /Thor/ }))
  await waitFor(() => expect(ownDevices).toEqual([odin, deck]))
  expect(addDevices).toHaveBeenCalledExactlyOnceWith({
    deviceIds: [deck.id],
    startsWithDevices: true,
  })
})

it('offers to load the devices again in the device window', async () => {
  const pointer = userEvent.setup()
  user.isSignedIn = true
  readPreferences.mockRejectedValueOnce(new Error('Offline'))
  renderHome(`/?deviceId=${deck.id}`)

  const title = await screen.findByRole('heading', { level: 1, name: 'AYN Thor' })
  await pointer.click(within(title).getByRole('button'))
  const dialog = await screen.findByRole('dialog', { name: 'Your devices' })
  expect(await within(dialog).findByText('Your devices could not be loaded')).toBeVisible()

  await pointer.click(within(dialog).getByRole('button', { name: 'Try again' }))
  const thor = await within(dialog).findByRole('checkbox', { name: /Thor/ })
  expect(within(dialog).getByRole('checkbox', { name: /Odin 2/ })).toBeChecked()

  await pointer.click(thor)
  await waitFor(() => expect(thor).toBeChecked())
  await pointer.click(thor)
  await waitFor(() => expect(removeDevice).toHaveBeenCalledExactlyOnceWith({ deviceId: deck.id }))
  expect(addDevices).toHaveBeenCalledExactlyOnceWith({
    deviceIds: [deck.id],
    startsWithDevices: true,
  })
  await waitFor(() => expect(thor).not.toBeChecked())
  expect(within(dialog).getByRole('checkbox', { name: /Odin 2/ })).toBeChecked()
})

it('adds the first of two devices that are pressed quickly', async () => {
  user.isSignedIn = true
  ownDevices = []
  renderHome()

  const thor = await screen.findByRole('button', { name: /AYN Thor/ })
  const other = await screen.findByRole('button', { name: /AYN Odin 2/ })
  await waitFor(() => expect(thor).toBeEnabled())
  fireEvent.click(thor)
  fireEvent.click(other)

  const title = await screen.findByRole('heading', { level: 1, name: 'AYN Thor' })
  await waitFor(() => expect(within(title).getByRole('button')).toHaveFocus())
  expect(ownDevices).toEqual([deck])
  expect(addDevices).toHaveBeenCalledOnce()
})

async function closeWindowWhileSaving(saving: Promise<void>) {
  const pointer = userEvent.setup()
  user.isSignedIn = true
  ownDevices = []
  addDevices.mockImplementationOnce(async () => {
    await saving
    ownDevices = [deck]
    return { devicePreferences: toPreferences(), defaultToUserDevices: true }
  })
  renderHome('/?deviceId=all')

  const more = await screen.findByRole('button', { name: 'Choose another device' })
  await waitFor(() => expect(more).toBeEnabled())
  await pointer.click(more)
  const dialog = await screen.findByRole('dialog', { name: 'Your devices' })
  await pointer.click(await within(dialog).findByRole('checkbox', { name: /Thor/ }))
  await pointer.click(within(dialog).getByRole('button', { name: 'Done' }))
  expect(dialog).toBeVisible()
  return { pointer, dialog }
}

it('shows a device that is still being saved when the window is closed', async () => {
  const saving = Promise.withResolvers<void>()
  const { dialog } = await closeWindowWhileSaving(saving.promise)
  expect(replace).not.toHaveBeenCalled()

  saving.resolve()
  await waitFor(() => expect(dialog).not.toBeInTheDocument())
  expect(replace).toHaveBeenCalledExactlyOnceWith('/', { scroll: false })
})

it('closes the window when a device could not be saved', async () => {
  const saving = Promise.withResolvers<void>()
  const { dialog } = await closeWindowWhileSaving(saving.promise)

  saving.reject(new Error('Offline'))
  await waitFor(() => expect(dialog).not.toBeInTheDocument())
  expect(replace).not.toHaveBeenCalled()
})

it('closes the window at the second press while a save does not end', async () => {
  const { pointer, dialog } = await closeWindowWhileSaving(new Promise(() => undefined))

  await pointer.click(within(dialog).getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(dialog).not.toBeInTheDocument())
})
