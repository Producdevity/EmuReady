import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type PropsWithChildren } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { createApiWrapper } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { HomeGames } from './components/HomeGames'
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

const readGames = vi.fn<(input: unknown) => unknown>()
let ownDevices = [odin]
const readRatings = vi.fn<(input: unknown) => unknown>()

const idOf = (input: unknown) => z.object({ id: z.string() }).parse(input).id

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
      allTime: [
        {
          id: deck.id,
          brandName: 'AYN',
          modelName: 'Thor',
          socName: 'Snapdragon 8 Gen 2',
          recentListingCount: 1658,
        },
      ],
      thisMonth: [],
      thisWeek: [],
    }),
    'devices.byId': (input) => [odin, deck].find(({ id }) => id === idOf(input)),
    'userPreferences.get': () => ({
      devicePreferences: ownDevices.map((device) => ({ deviceId: device.id, device })),
    }),
  })
  return render(
    <>
      <HomeStart />
      <HomeRatings />
      <HomeGames />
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
  ownDevices = [odin]
})

it('lets a new visitor choose a device and answers for all devices until then', async () => {
  readGames.mockReturnValue({ scope: 'all', hardwareName: null, games: [celeste] })
  renderHome()

  expect(
    await screen.findByRole('heading', { level: 1, name: 'Check if a game runs on your device' }),
  ).toBeVisible()
  expect((await screen.findByText('2 of 5')).parentElement?.parentElement).toHaveTextContent(
    'Playable, 2 of 5 reports, newest Jan 2024',
  )
  expect(
    await screen.findByRole('heading', { name: 'Games that run well on most devices' }),
  ).toBeVisible()
  expect(screen.getByRole('link', { name: /Celeste/ })).toHaveTextContent('Perfect, 65 reports')

  await userEvent.click(await screen.findByRole('button', { name: /AYN Thor/ }))
  expect(replace).toHaveBeenCalledWith(`/?deviceId=${deck.id}`, { scroll: false })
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

  await userEvent.click(screen.getByRole('button', { name: 'Another device' }))
  expect(replace).toHaveBeenCalledWith('/?deviceId=all', { scroll: false })
})

it('remembers the device of a visitor without an account', async () => {
  renderHome(`/?deviceId=${deck.id}`)

  await userEvent.click(await screen.findByRole('button', { name: 'Save as my device' }))

  expect(await screen.findByRole('heading', { level: 1, name: 'AYN Thor' })).toBeVisible()
  expect(window.localStorage.getItem(storageKeys.reportFilters.myDevices)).toBe(
    JSON.stringify([{ id: deck.id, name: 'AYN Thor' }]),
  )
})

it('switches between the devices of the viewer', async () => {
  user.isSignedIn = true
  ownDevices = [odin, deck]
  renderHome()

  await userEvent.click(await screen.findByRole('radio', { name: 'AYN Thor' }))
  expect(replace).toHaveBeenCalledWith(`/?deviceId=${deck.id}`, { scroll: false })
})

it('prefers the device in the address and leads back to the own one', async () => {
  user.isSignedIn = true
  renderHome(`/?deviceId=${deck.id}`)

  expect(await screen.findByRole('heading', { level: 2, name: 'AYN Thor' })).toBeVisible()
  expect(await screen.findByRole('button', { name: /AYN Thor/, pressed: true })).toBeVisible()

  await userEvent.click(await screen.findByRole('button', { name: 'Back to AYN Odin 2' }))
  expect(replace).toHaveBeenCalledWith(`/?deviceId=${odin.id}`, { scroll: false })
})

it('keeps the empty board when a device has no reports', async () => {
  readRatings.mockReturnValue([{ rank: 1, label: 'Perfect', count: 0 }])
  renderHome(`/?deviceId=${deck.id}`)

  expect(await screen.findByText('No reports for this device yet.')).toBeVisible()
  expect(screen.getByRole('figure')).toBeVisible()
})
