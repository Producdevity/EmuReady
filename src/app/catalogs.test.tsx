import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type PropsWithChildren, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiWrapper } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { DevicesPage } from './devices/DevicesPage'
import { EmulatorsPage } from './emulators/EmulatorsPage'
import type * as Clerk from '@clerk/nextjs'

const user = vi.hoisted(() => ({ isLoaded: true, isSignedIn: false }))

vi.mock('next/navigation', () => import('@/test/navigation'))
vi.mock('@clerk/nextjs', async (importOriginal) => ({
  ...(await importOriginal<typeof Clerk>()),
  useUser: () => user,
}))

vi.mock('@/components/retrocatalog', () => ({ RetroCatalogButton: () => null }))

const odinId = '00000000-0000-4000-a000-000000000001'
const pocketId = '00000000-0000-4000-a000-000000000002'
const chipId = '00000000-0000-4000-b000-000000000001'
const emulatorId = '00000000-0000-4000-c000-000000000001'

const chip = { id: chipId, name: 'Snapdragon 8 Gen 2', manufacturer: 'Qualcomm' }
const odin = device(odinId, 'AYN', 'Odin 2', 12)
const pocket = device(pocketId, 'Retroid', 'Pocket 5', 0)
const eden = {
  id: emulatorId,
  name: 'Eden',
  logo: null,
  description: null,
  repositoryUrl: 'https://git.example.org/eden',
  officialUrl: null,
  androidGithubRepoUrl: null,
  systems: [{ id: 'switch', name: 'Nintendo Switch', key: null }],
  verifiedDevelopers: [],
  _count: { listings: 4 },
}

const deviceList = vi.fn<(input: unknown) => unknown>()
const saveDevices = vi.fn<(input: unknown) => unknown>()

function device(id: string, brand: string, modelName: string, listings: number) {
  return {
    id,
    modelName,
    brand: { id: brand, name: brand },
    soc: { ...chip, architecture: 'ARM64', processNode: '4nm' },
    _count: { listings },
  }
}

function pagination(total: number) {
  return { total, page: 1, limit: 60, pages: 1, offset: 0 }
}

function renderPage(page: ReactNode, path: string) {
  window.history.replaceState(null, '', path)
  const ApiWrapper = createApiWrapper({
    'deviceBrands.get': () => [
      { id: 'AYN', name: 'AYN', _count: { devices: 1 } },
      { id: 'Retroid', name: 'Retroid', _count: { devices: 1 } },
      { id: 'AMD', name: 'AMD', _count: { devices: 0 } },
    ],
    'devices.get': deviceList,
    'devices.byId': (input) => (JSON.stringify(input).includes(odinId) ? odin : pocket),
    'socs.byId': () => chip,
    'emulators.get': () => ({ emulators: [eden], pagination: pagination(1) }),
    'emulators.byId': () => eden,
    'performanceScales.get': () => [
      { id: 1, label: 'Perfect', rank: 1 },
      { id: 3, label: 'Playable', rank: 3 },
    ],
    'listings.statistics': () => ({
      listings: 12,
      pcListings: 2,
      games: 5,
      emulators: 1,
      devices: 2,
    }),
    'reportRatings.counts': (input) => {
      const hasReports = !JSON.stringify(input).includes(pocketId)
      return [
        {
          rank: 1,
          label: 'Perfect',
          count: hasReports ? 9 : 0,
          newestAt: hasReports ? new Date(2024, 0, 11) : null,
        },
        { rank: 3, label: 'Playable', count: hasReports ? 3 : 0, newestAt: null },
      ]
    },
    'reportRatings.wellRatedGames': () => ({ scope: 'all', hardwareName: null, games: [] }),
    'reportRatings.deviceSystems': () => [
      {
        id: 'switch',
        name: 'Nintendo Switch',
        good: 8,
        total: 10,
        bestEmulator: { id: emulatorId, name: 'Eden', logo: null, good: 6, total: 7 },
      },
      { id: 'ps3', name: 'PlayStation 3', good: 1, total: 6, bestEmulator: null },
      { id: 'ps2', name: 'PlayStation 2', good: 3, total: 6, bestEmulator: null },
    ],
    'reportRatings.emulatorSettings': () => ({
      reportCount: 9,
      settings: [{ id: 'accuracy', label: 'Accuracy', value: 'Extreme', count: 5, total: 6 }],
    }),
    'devices.trendingSummary': () => ({
      allTime: [
        {
          id: odinId,
          brandName: 'AYN',
          modelName: 'Odin 2',
          socName: chip.name,
          recentListingCount: 12,
        },
      ],
      thisMonth: [],
      thisWeek: [],
    }),
    'emulators.trending': () => [
      { id: emulatorId, name: 'Eden', logo: null, systems: ['Nintendo Switch'], listingCount: 4 },
    ],
    'pcListings.get': () => ({ pcListings: [], pagination: pagination(2) }),
    'userPreferences.get': () => ({
      devicePreferences: [{ id: 'saved', deviceId: pocketId, device: pocket }],
    }),
    'userPreferences.bulkUpdateDevices': saveDevices,
  })
  return render(page, {
    wrapper: (props: PropsWithChildren) => (
      <UrlProvider>
        <ApiWrapper>{props.children}</ApiWrapper>
      </UrlProvider>
    ),
  })
}

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockReturnValue()
  user.isSignedIn = false
  deviceList.mockReset().mockReturnValue({ devices: [odin, pocket], pagination: pagination(2) })
  saveDevices.mockReset().mockReturnValue([])
})

describe('DevicesPage', () => {
  it('starts with the devices of the viewer and the most reported ones', async () => {
    user.isSignedIn = true
    renderPage(<DevicesPage />, '/devices')

    const own = await screen.findByRole('region', { name: 'My devices' })
    expect(within(own).getByRole('link', { name: /Retroid Pocket 5/ })).toBeVisible()
    const most = await screen.findByRole('region', { name: 'Most reported' })
    expect(within(most).getByRole('link', { name: /AYN Odin 2/ })).toHaveTextContent('12')
  })

  it('highlights one row of the open device, and the pressed one after a click', async () => {
    renderPage(<DevicesPage />, `/devices?deviceId=${odinId}`)
    const most = await screen.findByRole('region', { name: 'Most reported' })
    const inMost = within(most).getByRole('link', { name: /Odin 2/ })
    const inBrand = within(screen.getByRole('region', { name: 'AYN' })).getByRole('link', {
      name: /Odin 2/,
    })
    expect(inMost).toHaveAttribute('aria-current', 'page')
    expect(inBrand).not.toHaveAttribute('aria-current')

    await userEvent.click(inBrand)

    expect(inBrand).toHaveAttribute('aria-current', 'page')
    expect(inMost).not.toHaveAttribute('aria-current')
  })

  it('leaves both out of a search', async () => {
    user.isSignedIn = true
    renderPage(<DevicesPage />, '/devices?search=odin')

    expect(await screen.findByRole('region', { name: 'AYN' })).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Most reported' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'My devices' })).toBeNull()
  })

  it('names the systems that run well and poorly on the open device', async () => {
    renderPage(<DevicesPage />, `/devices?deviceId=${odinId}`)

    const good = await screen.findByRole('link', { name: /Nintendo Switch/ })
    expect(good).toHaveAttribute('href', `/games?deviceIds=${odinId}&systemIds=switch`)
    expect(good).toHaveTextContent('8 of 10 reports Great or better')
    expect(good).toHaveTextContent('Best emulatorEden')
    expect(screen.getByRole('link', { name: /PlayStation 3/ })).toBeVisible()
    expect(screen.queryByRole('link', { name: /PlayStation 2/ })).toBeNull()
  })

  it('lists the devices under their brand and counts brands that have devices', async () => {
    renderPage(<DevicesPage />, '/devices')

    const brand = await screen.findByRole('region', { name: 'AYN' })
    expect(within(brand).getByRole('link', { name: /Odin 2/ })).toHaveAttribute(
      'href',
      `/devices?deviceId=${odinId}`,
    )
    expect(await screen.findByRole('heading', { level: 1, name: '2 devices' })).toBeVisible()
    expect(within(brand).getByRole('heading', { level: 2 })).toHaveTextContent('AYN1')
    expect(screen.getByText('Handhelds, phones and tablets from 2 brands.')).toBeVisible()
  })

  it('opens the device in the address with its ratings and its reports', async () => {
    renderPage(<DevicesPage />, `/devices?search=ayn&deviceId=${odinId}`)

    expect(await screen.findByRole('heading', { level: 2, name: 'AYN Odin 2' })).toBeVisible()
    expect((await screen.findByText('9 of 12')).parentElement).toHaveTextContent(
      '9 of 12 reports, newest Jan 2024',
    )
    expect(screen.getByRole('link', { name: 'View reports' })).toHaveAttribute(
      'href',
      `/listings?deviceIds=${odinId}`,
    )
    expect(screen.getByRole('link', { name: 'All devices' })).toHaveAttribute(
      'href',
      '/devices?search=ayn',
    )
  })

  it('offers the reports of the chip when the device has none', async () => {
    renderPage(<DevicesPage />, `/devices?deviceId=${pocketId}`)

    expect(await screen.findByText('No reports for this device yet.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'Reports for the same chip' })).toHaveAttribute(
      'href',
      `/listings?socIds=${chipId}`,
    )
  })

  it('sends the search, the order and the chip in the address to the list', async () => {
    renderPage(<DevicesPage />, `/devices?search=odin&socId=${chipId}&page=2&order=reports`)

    await waitFor(() =>
      expect(deviceList).toHaveBeenCalledWith(
        expect.objectContaining({
          search: 'odin',
          socId: chipId,
          page: 2,
          sortField: 'listings',
          sortDirection: 'desc',
        }),
      ),
    )
    expect(screen.queryByRole('navigation', { name: 'Brands by first letter' })).toBeNull()
  })

  it('keeps the typed search in the address and returns to the first page', async () => {
    renderPage(<DevicesPage />, '/devices?page=2')

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search devices' }), 'pocket')

    await waitFor(() => expect(window.location.search).toBe('?search=pocket'))
    await waitFor(() =>
      expect(deviceList).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'pocket', page: 1 }),
      ),
    )
  })

  it('sorts the devices by their chip, from Z to A', async () => {
    renderPage(<DevicesPage />, '/devices')
    await screen.findByRole('region', { name: 'AYN' })

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Order' }), 'Chip, Z to A')

    await waitFor(() =>
      expect(deviceList).toHaveBeenLastCalledWith(
        expect.objectContaining({ sortField: 'soc', sortDirection: 'desc' }),
      ),
    )
  })

  it('adds a device to the saved ones without dropping the others', async () => {
    user.isSignedIn = true
    renderPage(<DevicesPage />, `/devices?deviceId=${odinId}`)

    const button = await screen.findByRole('button', { name: 'My device' })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(button)

    await waitFor(() => expect(saveDevices).toHaveBeenCalledWith({ deviceIds: [pocketId, odinId] }))
  })
})

describe('EmulatorsPage', () => {
  it('links the open emulator to its Handheld and PC Reports', async () => {
    renderPage(<EmulatorsPage />, `/emulators?emulatorId=${emulatorId}`)

    expect(await screen.findByRole('link', { name: '2 PC Reports' })).toHaveAttribute(
      'href',
      `/pc-listings?emulatorIds=${emulatorId}`,
    )
    expect(screen.getByRole('link', { name: 'Handheld Reports' })).toHaveAttribute(
      'href',
      `/listings?emulatorIds=${emulatorId}`,
    )
    expect(screen.getByRole('link', { name: 'Repository' })).toHaveAttribute(
      'href',
      eden.repositoryUrl,
    )
  })
})
