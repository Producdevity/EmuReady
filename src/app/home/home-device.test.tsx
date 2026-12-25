import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type PropsWithChildren } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { HomeDevice } from './components/HomeDevice'
import { HomeGames } from './components/HomeGames'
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

function report(id: string, title: string) {
  return {
    id,
    gameId: title,
    game: {
      id: title,
      title,
      imageUrl: null,
      boxartUrl: null,
      bannerUrl: null,
      system: { id: 'switch', name: 'Nintendo Switch', key: null },
    },
    performance: { id: 1, label: 'Perfect', rank: 1, description: null },
  }
}

const readReports = vi.fn<(input: unknown) => unknown>()
const readRatings = vi.fn<(input: unknown) => unknown>()

function renderHome(path = '/') {
  window.history.replaceState(null, '', path)
  const ApiWrapper = createApiWrapper({
    'performanceScales.get': () => [
      { id: 1, label: 'Perfect', rank: 1 },
      { id: 2, label: 'Great', rank: 2 },
      { id: 3, label: 'Playable', rank: 3 },
    ],
    'reportRatings.counts': readRatings,
    'listings.get': readReports,
    'devices.byId': () => deck,
    'userPreferences.get': () => ({ devicePreferences: [{ deviceId: odin.id, device: odin }] }),
  })
  return render(
    <>
      <HomeDevice />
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
  user.isSignedIn = false
  replace.mockReset()
  readRatings.mockReset().mockReturnValue([
    { rank: 1, label: 'Perfect', count: 2 },
    { rank: 2, label: 'Great', count: 1 },
    { rank: 3, label: 'Playable', count: 2 },
  ])
  readReports.mockReset().mockReturnValue({
    listings: [report('1', 'Celeste'), report('2', 'Celeste'), report('3', 'Hades')],
    pagination: { total: 3 },
  })
})

it('answers for all devices and names each well rated game once', async () => {
  renderHome()

  expect(await screen.findByText(/of 5 reports say Great or better/)).toHaveTextContent('3')
  expect(screen.getByText('One dot is 1 report')).toBeVisible()
  expect(await screen.findAllByRole('link', { name: /Celeste/ })).toHaveLength(1)
  expect(screen.getByRole('heading', { name: 'Games that run well' })).toBeVisible()
  expect(readReports).toHaveBeenCalledWith(expect.objectContaining({ performanceIds: [1, 2] }))
})

it('starts with the device saved in the profile and can go back to all devices', async () => {
  user.isSignedIn = true
  renderHome()

  expect(await screen.findByRole('heading', { name: 'Run well on AYN Odin 2' })).toBeVisible()
  expect(readReports).not.toHaveBeenCalledWith(
    expect.not.objectContaining({ deviceIds: [odin.id] }),
  )

  expect(readRatings).toHaveBeenLastCalledWith({ deviceId: odin.id })

  await userEvent.click(screen.getByRole('button', { name: /clear/i }))
  expect(replace).toHaveBeenCalledWith('/?deviceId=all', { scroll: false })
})

it('prefers the device in the address', async () => {
  user.isSignedIn = true
  renderHome(`/?deviceId=${deck.id}`)

  expect(await screen.findByRole('heading', { name: 'Run well on AYN Thor' })).toBeVisible()
})

it('says when a device has no reports', async () => {
  readRatings.mockReturnValue([{ rank: 1, label: 'Perfect', count: 0 }])
  renderHome(`/?deviceId=${deck.id}`)

  expect(await screen.findByText('No reports for this device yet.')).toBeVisible()
  expect(screen.queryByRole('figure')).toBeNull()
})
