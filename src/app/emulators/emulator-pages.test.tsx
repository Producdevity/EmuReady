import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type PropsWithChildren, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import storageKeys from '@/data/storageKeys'
import { createApiWrapper } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { EmulatorPage } from './[name]/components/EmulatorPage'
import { EmulatorsPage } from './EmulatorsPage'

vi.mock('next/navigation', () => import('@/test/navigation'))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: null, isSignedIn: false, isLoaded: true }),
}))

const id = (number: number) => `00000000-0000-4000-a000-00000000000${number}`
const odin = { id: id(1), name: 'AYN Odin 2' }
const eden = { id: id(2), name: 'Eden', address: 'eden', logo: null }
const sudachi = { id: id(3), name: 'Sudachi', address: 'sudachi', logo: null }
const skyline = { id: id(4), name: 'Skyline', address: 'skyline', logo: null }
const system = { id: 'switch', name: 'Nintendo Switch' }
const edenRatings = [30, 20, 10, 0, 0, 0, 0, 0]
const sudachiRatings = [1, 1, 2, 0, 0, 0, 0, 0]
const noRatings = [0, 0, 0, 0, 0, 0, 0, 0]
const onOdin = {
  ...odin,
  address: 'ayn-odin-2',
  chip: 'Snapdragon 8 Gen 2',
  ratings: [4, 0, 1, 0, 0, 0, 0, 0],
}

const emulatorList = {
  emulators: [eden, skyline, sudachi].map((emulator) => ({
    ...emulator,
    systemIds: [system.id],
    _count: {
      listings: emulator.id === skyline.id ? 0 : 58,
      pcListings: emulator.id === skyline.id ? 0 : 2,
    },
    reportCount: emulator.id === skyline.id ? 0 : 60,
  })),
  systems: [
    {
      ...system,
      key: null,
      reportCount: 64,
      allDevices: {
        results: [
          { emulatorId: eden.id, ratings: edenRatings },
          { emulatorId: sudachi.id, ratings: sudachiRatings },
        ],
        bestGames: [],
      },
      onDevice: { results: [{ emulatorId: sudachi.id, ratings: onOdin.ratings }], bestGames: [] },
    },
  ],
}

const edenResults = {
  ratings: edenRatings,
  pcReportCount: 2,
  onDevice: null as typeof onOdin | null,
  devices: [onOdin],
  chips: [
    {
      id: 'chip',
      name: 'Snapdragon 8 Gen 2',
      address: 'snapdragon-8-gen-2',
      ratings: onOdin.ratings,
    },
  ],
  alternatives: [
    {
      system,
      emulatorCount: 3,
      allDevices: [
        { emulator: eden, place: 1, ratings: edenRatings },
        { emulator: sudachi, place: 2, ratings: sudachiRatings },
      ],
      onDevice: [{ emulator: eden, place: 1, ratings: onOdin.ratings }],
    },
  ],
}

const record = {
  ...eden,
  description: 'Runs **Switch** games.',
  officialUrl: 'https://eden.example.org',
  repositoryUrl: 'https://git.example.org/eden',
  androidGithubRepoUrl: null,
  systems: [system],
}

const readEmulators = vi.fn<(input: unknown) => unknown>()
const readEmulator = vi.fn<(input: unknown) => unknown>()

function renderPage(page: ReactNode, path: string) {
  window.history.replaceState(null, '', path)
  const ApiWrapper = createApiWrapper({
    'hardwareResults.emulators': readEmulators,
    'hardwareResults.emulator': readEmulator,
    'performanceScales.get': () => [
      { id: 1, label: 'Perfect', rank: 1 },
      { id: 2, label: 'Great', rank: 2 },
    ],
    'reportRatings.wellRatedGames': () => ({ scope: 'all', hardwareName: null, games: [] }),
    'reportRatings.emulatorSettings': () => ({
      reportCount: 9,
      settings: [{ id: 'accuracy', label: 'Accuracy', value: 'Extreme', count: 5, total: 6 }],
    }),
    'listings.get': () => ({ listings: [] }),
    'pcListings.get': () => ({ pcListings: [] }),
    'devices.getByIds': () => [{ id: odin.id, soc: { id: 'chip', name: 'Snapdragon 8 Gen 2' } }],
    'emulators.byId': () => ({
      ...eden,
      verifiedDevelopers: [
        { id: 'verified', user: { id: id(9), name: 'Lead', profileImage: null } },
      ],
    }),
  })
  return render(page, {
    wrapper: (props: PropsWithChildren) => (
      <UrlProvider>
        <ApiWrapper>{props.children}</ApiWrapper>
      </UrlProvider>
    ),
  })
}

const list = <EmulatorsPage firstPage={Promise.resolve(null)} />
const detail = <EmulatorPage emulator={record} firstPage={Promise.resolve(null)} />

function ownOdin() {
  window.localStorage.setItem(storageKeys.reportFilters.myDevices, JSON.stringify([odin]))
}

async function chooseResults(shown: string, next: string) {
  await userEvent.click(await screen.findByRole('button', { name: `Results from ${shown}` }))
  await userEvent.click(await screen.findByRole('option', { name: next }))
}

beforeEach(() => {
  window.localStorage.clear()
  vi.spyOn(window, 'scrollTo').mockReturnValue()
  readEmulators.mockReset().mockReturnValue(emulatorList)
  readEmulator.mockReset().mockReturnValue(edenResults)
})

describe('the list of emulators', () => {
  it('opens from a link with a broken anchor', async () => {
    renderPage(list, '/emulators#%')
    expect(await screen.findByRole('heading', { name: 'Emulators' })).toBeVisible()
    expect(await screen.findByRole('heading', { name: /Nintendo Switch/ })).toBeVisible()
  })

  it('ranks them per system and names those without reports', async () => {
    renderPage(list, '/emulators')

    const section = await screen.findByRole('region', { name: 'Nintendo Switch' })
    expect(screen.getByText('3 emulators for 1 system')).toBeVisible()
    const links = within(section).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/emulators/eden',
      '/emulators/sudachi',
      '/emulators/skyline',
    ])
    expect(links[0]).toHaveTextContent('83%')
    expect(within(section).getByText('No reports')).toBeVisible()
  })

  it('shows the results of the own device until all devices are chosen', async () => {
    ownOdin()
    renderPage(list, '/emulators')

    const section = await screen.findByRole('region', { name: 'Nintendo Switch' })
    expect(readEmulators).toHaveBeenCalledExactlyOnceWith({ deviceId: odin.id })
    expect(within(section).getAllByRole('link')[0]).toHaveTextContent('Sudachi')
    expect(within(section).getByText('No reports on AYN Odin 2')).toBeVisible()

    await chooseResults('AYN Odin 2', 'All devices')

    expect(window.location.search).toBe('?results=all')
    expect(within(section).getAllByRole('link')[0]).toHaveTextContent('Eden')

    await chooseResults('All devices', 'AYN Odin 2')
    expect(window.location.search).toBe('')
    expect(within(section).getAllByRole('link')[0]).toHaveTextContent('Sudachi')
  })

  it('lists all of them by name', async () => {
    renderPage(list, '/emulators?view=az')

    expect(await screen.findByRole('link', { name: /Skyline/ })).toHaveAttribute(
      'href',
      '/emulators/skyline',
    )
    expect(screen.queryByRole('region', { name: 'Nintendo Switch' })).toBeNull()
  })

  it('searches in names and says when nothing is found', async () => {
    renderPage(list, '/emulators')

    const search = await screen.findByRole('searchbox', { name: 'Search emulators or systems' })
    await userEvent.type(search, 'eden')
    expect(await screen.findByRole('link', { name: /Eden/ })).toBeVisible()
    expect(screen.queryByRole('link', { name: /Sudachi/ })).toBeNull()

    await userEvent.type(search, 'x')
    expect(await screen.findByText('No emulator found for “edenx”')).toBeVisible()
  })

  it('offers another try when loading fails', async () => {
    readEmulators.mockImplementationOnce(() => {
      throw new Error('Offline')
    })
    renderPage(list, '/emulators')

    expect(await screen.findByText('The emulators could not be loaded')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: /again/i }))
    expect(await screen.findByRole('region', { name: 'Nintendo Switch' })).toBeVisible()
  })
})

describe('the page of an emulator', () => {
  it('has its links, reports, settings, devices and developers', async () => {
    renderPage(detail, '/emulators/eden')

    expect(await screen.findByRole('region', { name: 'Verified developers' })).toBeVisible()
    expect(screen.getByRole('heading', { level: 1, name: 'Eden' })).toBeVisible()
    expect(screen.getByText(/of 60 reports are Great or better/)).toHaveTextContent('50')
    const targets = {
      'Add Handheld Report': '/listings/new',
      'Add PC Report': '/pc-listings/new',
      '58 Handheld Reports': `/listings?emulatorIds=${eden.id}`,
      '2 PC Reports': `/pc-listings?emulatorIds=${eden.id}`,
      'Nintendo Switch': '/emulators#nintendo-switch',
      'View all 3 emulators for Nintendo Switch': '/emulators#nintendo-switch',
    }
    for (const [name, href] of Object.entries(targets)) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href)
    }
    expect(screen.getByRole('link', { name: /^Website/ })).toHaveAttribute(
      'href',
      record.officialUrl,
    )
    expect(screen.getByRole('link', { name: /^Source code/ })).toHaveAttribute(
      'href',
      record.repositoryUrl,
    )
    const others = screen.getByRole('region', { name: 'Emulators for Nintendo Switch' })
    expect(within(others).getByRole('link', { name: /Eden/ })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByText('Extreme')).toBeVisible()
    expect(screen.getByRole('link', { name: /Lead/ })).toBeVisible()
  })

  it('compares devices and chips', async () => {
    renderPage(detail, '/emulators/eden')

    const devices = await screen.findByRole('region', { name: 'Devices' })
    expect(within(devices).getByRole('link', { name: /AYN Odin 2/ })).toHaveAttribute(
      'href',
      '/devices/ayn-odin-2',
    )
    await userEvent.click(within(devices).getByRole('radio', { name: 'Chips' }))
    expect(within(devices).getByRole('link', { name: /Snapdragon/ })).toHaveAttribute(
      'href',
      '/devices?chip=snapdragon-8-gen-2',
    )
  })

  it('starts with the results of the own device', async () => {
    ownOdin()
    readEmulator.mockReturnValue({ ...edenResults, onDevice: onOdin })
    renderPage(detail, '/emulators/eden')

    expect(await screen.findByText(/of 5 reports are Great or better/)).toHaveTextContent('4')
    expect(await screen.findByText('Results from AYN Odin 2')).toBeVisible()
    await chooseResults('AYN Odin 2', 'All devices')
    expect(await screen.findByText(/of 60 reports are Great or better/)).toBeVisible()
  })

  it('says when the own device has no reports for it', async () => {
    ownOdin()
    renderPage(detail, '/emulators/eden')

    expect(
      await screen.findByText('No reports on AYN Odin 2. Results from all devices.'),
    ).toBeVisible()
    expect(screen.getByText(/of 60 reports are Great or better/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Results from AYN Odin 2' })).toBeVisible()
  })

  it('shows PC ratings and links without inventing a Handheld Report', async () => {
    readEmulator.mockReturnValue({
      ...edenResults,
      ratings: [2, 0, 0, 0, 0, 0, 0, 0],
      devices: [],
      chips: [],
    })
    renderPage(detail, '/emulators/eden')
    expect(await screen.findByRole('link', { name: '2 PC Reports' })).toHaveAttribute(
      'href',
      `/pc-listings?emulatorIds=${eden.id}`,
    )
    expect(screen.queryByRole('link', { name: /^[0-9]+ Handheld Report/ })).toBeNull()
    expect(screen.queryByText(/No reports for Eden/)).toBeNull()
  })

  it('asks for the first report when there is none, and keeps the other emulators', async () => {
    readEmulator.mockReturnValue({
      ...edenResults,
      ratings: noRatings,
      devices: [],
      chips: [],
      pcReportCount: 0,
    })
    renderPage(detail, '/emulators/eden')

    expect(await screen.findByText('No reports for Eden')).toBeVisible()
    expect(
      screen.queryByRole('link', { name: /^(View |[0-9]+ )(Handheld|PC) Reports?/ }),
    ).toBeNull()
    expect(screen.getByRole('link', { name: 'Add Handheld Report' })).toBeVisible()
    expect(
      await screen.findByRole('region', { name: 'Emulators for Nintendo Switch' }),
    ).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Devices' })).toBeNull()
  })
})
