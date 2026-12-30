import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type PropsWithChildren, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as z from 'zod'
import storageKeys from '@/data/storageKeys'
import { useRefreshReportLists } from '@/hooks/useRefreshReportLists'
import { createApiWrapper } from '@/test/api'
import { UrlProvider } from '@/test/navigation'
import { DevicePage } from './[name]/components/DevicePage'
import { DevicesPage } from './DevicesPage'

vi.mock('next/navigation', () => import('@/test/navigation'))
vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({ user: null, isSignedIn: false, isLoaded: true }),
}))
vi.mock('@/components/retrocatalog', () => ({ RetroCatalogButton: () => null }))

const id = (number: number) => `00000000-0000-4000-a000-00000000000${number}`
const brand = { id: id(1), name: 'AYN', address: 'ayn' }
const chip = {
  id: id(2),
  name: 'Snapdragon 8 Gen 2',
  address: 'snapdragon-8-gen-2',
  maker: 'Qualcomm',
  architecture: 'ARM64',
  process: '4nm',
  graphics: null,
  deviceCount: 2,
}
const eden = { id: id(3), name: 'Eden', address: 'eden', logo: null }
const ratings = [6, 3, 3, 0, 0, 0, 0, 0]
const fewRatings = [1, 0, 0, 0, 0, 0, 0, 0]
const noRatings = [0, 0, 0, 0, 0, 0, 0, 0]
const nintendoSwitch = { id: 'switch', name: 'Nintendo Switch' }
const playStation = { id: 'ps2', name: 'Sony PlayStation 2' }

function device(number: number, modelName: string) {
  return {
    id: id(number),
    name: `AYN ${modelName}`,
    address: `ayn-${modelName.toLowerCase().replaceAll(' ', '-')}`,
    modelName,
    brand,
    chip,
  }
}
const odin = device(5, 'Odin 2')
const thor = device(6, 'Thor')

function scope(counts: number[]) {
  const hasReports = counts.some((count) => count > 0)
  return {
    ratings: counts,
    systems: hasReports
      ? [{ ...nintendoSwitch, ratings: counts, best: { emulator: eden, ratings: counts } }]
      : [],
    otherSystems: hasReports ? [playStation] : [],
  }
}

function resultsOf(entry: typeof odin, own: number[], sameChip: number[] | null) {
  return {
    ...entry,
    chip: { ...chip, ratings: sameChip ?? own },
    own: scope(own),
    sameChip: sameChip && scope(sameChip),
    sameChipDevices: [],
  }
}

const cards = [odin, thor].map((entry) => ({
  id: entry.id,
  name: entry.name,
  address: entry.address,
  chip: { ...chip, reportCount: 12 },
  ratings: entry === odin ? ratings : noRatings,
}))
const brandGroup = { ...brand, deviceCount: 2, reportCount: 12 }
const deviceList = {
  devices: cards,
  reportCount: 12,
  brand: null,
  chip: null,
  pagination: { total: 2, page: 1, limit: 24, pages: 1, offset: 0, hasNextPage: false },
}
const DeviceInput = z.object({ device: z.string() })

const readDevices = vi.fn<(input: unknown) => unknown>()
const readDevice = vi.fn<(input: unknown) => unknown>()

function renderPage(page: ReactNode, path: string) {
  window.history.replaceState(null, '', path)
  const ApiWrapper = createApiWrapper({
    'hardwareResults.devices': readDevices,
    'hardwareResults.device': readDevice,
    'hardwareResults.deviceGroups': (input) => ({
      deviceCount: 2,
      ratedDeviceCount: 1,
      brandCount: 1,
      groups: JSON.stringify(input).includes('chip')
        ? [{ ...chip, reportCount: 12 }]
        : [brandGroup],
    }),
    'performanceScales.get': () => [
      { id: 1, label: 'Perfect', rank: 1 },
      { id: 2, label: 'Great', rank: 2 },
    ],
    'reportRatings.wellRatedGames': () => ({ scope: 'all', hardwareName: null, games: [] }),
    'listings.get': () => ({ listings: [] }),
    'reportBrowse.options': () =>
      [odin, thor].map((entry) => ({
        id: entry.id,
        name: entry.name,
        detail: chip.name,
        ratings,
        shareRatings: ratings,
      })),
  })
  return render(page, {
    wrapper: (props: PropsWithChildren) => (
      <UrlProvider>
        <ApiWrapper>{props.children}</ApiWrapper>
      </UrlProvider>
    ),
  })
}

const list = <DevicesPage firstPage={Promise.resolve(null)} />
const detail = <DevicePage device={odin} firstPage={Promise.resolve(null)} />

function RefreshButton() {
  const refresh = useRefreshReportLists()
  return <button onClick={() => void refresh()}>Refresh</button>
}

function ownOdin() {
  window.localStorage.setItem(
    storageKeys.reportFilters.myDevices,
    JSON.stringify([{ id: odin.id, name: odin.name }]),
  )
}

beforeEach(() => {
  window.localStorage.clear()
  vi.spyOn(window, 'scrollTo').mockReturnValue()
  readDevices.mockReset().mockReturnValue(deviceList)
  readDevice
    .mockReset()
    .mockImplementation((input) =>
      DeviceInput.parse(input).device === thor.id
        ? resultsOf(thor, fewRatings, null)
        : resultsOf(odin, ratings, null),
    )
})

describe('the list of devices', () => {
  it('starts with the most reported ones and asks for the own device', async () => {
    renderPage(list, '/devices')

    expect(await screen.findByRole('heading', { level: 2, name: 'Most reported' })).toBeVisible()
    expect(screen.getByText('2 devices from 1 brand')).toBeVisible()
    expect(screen.getByRole('link', { name: /AYN Odin 2/ })).toHaveAttribute(
      'href',
      '/devices/ayn-odin-2',
    )
    expect(screen.getByRole('link', { name: /AYN Thor/ })).toHaveTextContent('12 with this chip')
    expect(screen.getByRole('button', { name: 'Choose device' })).toBeVisible()
  })

  it('shows the own device with its results', async () => {
    ownOdin()
    renderPage(list, '/devices')

    const own = await screen.findByRole('region', { name: 'Your device' })
    expect(await within(own).findByText('12 reports')).toBeVisible()
    expect(within(own).getByRole('link')).toHaveTextContent('Switch75%')
    expect(within(own).getByRole('button', { name: 'Edit your devices' })).toBeVisible()
  })

  it('opens a brand from the list beside the devices', async () => {
    renderPage(list, '/devices?page=2')

    const brands = await screen.findByRole('navigation', { name: 'Brands' })
    readDevices.mockReturnValue({ ...deviceList, brand: brandGroup })
    await userEvent.click(within(brands).getByRole('link', { name: /AYN/ }))

    expect(window.location.search).toBe('?brand=ayn')
    expect(await screen.findByRole('heading', { level: 2, name: 'AYN' })).toBeVisible()
    expect(readDevices).toHaveBeenLastCalledWith(expect.objectContaining({ brand: 'ayn', page: 1 }))
    expect(within(brands).getByRole('link', { name: /AYN/ })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('shows the results of a chip above its devices', async () => {
    readDevices.mockReturnValue({ ...deviceList, chip: { ...chip, ratings } })
    renderPage(list, `/devices?chip=${chip.address}`)

    const results = await screen.findByRole('region', { name: `Results with ${chip.name}` })
    expect(within(results).getByText(/of 12 reports are Great or better/)).toHaveTextContent('9')
    expect(within(results).getByRole('link', { name: 'View reports' })).toHaveAttribute(
      'href',
      `/listings?socIds=${chip.id}`,
    )
    expect(within(results).getByText('Qualcomm')).toBeVisible()
    expect(within(results).queryByText('Graphics')).toBeNull()
  })

  it('searches and says when nothing is found', async () => {
    renderPage(list, '/devices?page=2')

    readDevices.mockReturnValue({ ...deviceList, devices: [] })
    await userEvent.type(
      await screen.findByRole('searchbox', { name: 'Search devices or chips' }),
      'zzz',
    )

    expect(await screen.findByText('No device found for “zzz”')).toBeVisible()
    expect(window.location.search).toBe('?search=zzz')
    expect(screen.queryByRole('button', { name: 'Choose device' })).toBeNull()
  })

  it('moves to the last page when the page in the address does not exist', async () => {
    const pagination = { ...deviceList.pagination, total: 26, pages: 2 }
    readDevices.mockImplementation((input) => {
      const { page } = z.object({ page: z.number() }).parse(input)
      return {
        ...deviceList,
        devices: page > 2 ? [] : cards,
        pagination: { ...pagination, page },
      }
    })
    renderPage(list, '/devices?page=9')

    expect(await screen.findByRole('link', { name: /AYN Odin 2/ })).toBeVisible()
    expect(window.location.search).toBe('?page=2')
  })

  it('offers another try when loading fails', async () => {
    readDevices.mockImplementationOnce(() => {
      throw new Error('Offline')
    })
    renderPage(list, '/devices')

    expect(await screen.findByText('The devices could not be loaded')).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: /again/i }))
    expect(await screen.findByRole('link', { name: /AYN Odin 2/ })).toBeVisible()
  })
})

describe('the page of a device', () => {
  it('has its chip, its results per system and the best emulator of each', async () => {
    renderPage(detail, '/devices/ayn-odin-2')

    const systems = await screen.findByRole('region', { name: 'Systems' })
    expect(screen.getByRole('heading', { level: 1, name: 'AYN Odin 2' })).toBeVisible()
    expect(screen.getByRole('link', { name: chip.name })).toHaveAttribute(
      'href',
      `/devices?chip=${chip.address}`,
    )
    expect(
      within(systems).getByRole('link', { name: 'Reports for Nintendo Switch' }),
    ).toHaveAttribute('href', `/listings?deviceIds=${odin.id}&systemIds=switch`)
    expect(within(systems).getByRole('link', { name: /Best results with ?Eden/ })).toHaveAttribute(
      'href',
      '/emulators/eden',
    )
    expect(within(systems).getByText('No reports for Sony PlayStation 2.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'View reports' })).toHaveAttribute(
      'href',
      `/listings?deviceIds=${odin.id}`,
    )
  })

  it('opens with the results of the chip when the device has few reports', async () => {
    readDevice.mockReturnValue(resultsOf(odin, fewRatings, ratings))
    renderPage(detail, '/devices/ayn-odin-2')

    expect(await screen.findByText('Most common rating on 2 devices')).toBeVisible()
    expect(screen.getByRole('radio', { name: /Same chip/ })).toBeChecked()

    await userEvent.click(screen.getByRole('radio', { name: /This device/ }))

    expect(window.location.search).toBe('?results=device')
    expect(await screen.findByText(/of 1 report is Great or better/)).toBeVisible()
    expect(screen.getByRole('link', { name: /Reported with ?Eden/ })).toBeVisible()
  })

  it('without reports leads to those of the chip, or asks for the first one', async () => {
    readDevice.mockReturnValue(resultsOf(odin, noRatings, ratings))
    const { unmount } = renderPage(detail, '/devices/ayn-odin-2')
    expect(await screen.findByRole('link', { name: 'Reports for the same chip' })).toHaveAttribute(
      'href',
      `/listings?socIds=${chip.id}`,
    )
    unmount()

    readDevice.mockReturnValue(resultsOf(odin, noRatings, null))
    renderPage(detail, '/devices/ayn-odin-2')
    expect(await screen.findByText('No reports for this device')).toBeVisible()
    expect(screen.queryByRole('region', { name: 'Systems' })).toBeNull()
  })

  it('compares two devices and stops again', async () => {
    renderPage(detail, '/devices/ayn-odin-2')

    await userEvent.click(
      await screen.findByRole('button', { name: 'Compare with another device' }),
    )
    const dialog = await screen.findByRole('dialog', { name: 'Compare with' })
    expect(within(dialog).queryByRole('button', { name: /AYN Odin 2/ })).toBeNull()
    await userEvent.click(await within(dialog).findByRole('button', { name: /AYN Thor/ }))

    expect(window.location.search).toBe(`?compare=${thor.id}`)
    const systems = screen.getByRole('region', { name: 'Systems' })
    expect(await within(systems).findByText('Thor')).toBeVisible()
    expect(within(systems).getByText('Odin 2')).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Stop comparing' }))
    expect(window.location.search).toBe('')
    expect(within(systems).queryByText('Thor')).toBeNull()
  })

  it('becomes an own device and can be removed', async () => {
    renderPage(detail, '/devices/ayn-odin-2')

    await userEvent.click(await screen.findByRole('button', { name: 'Set as your device' }))
    const button = await screen.findByRole('button', { name: 'Your device', pressed: true })
    expect(window.localStorage.getItem(storageKeys.reportFilters.myDevices)).toContain(odin.id)

    await userEvent.click(button)
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Set as your device' })).toBeVisible(),
    )
  })

  it('counts again after a report changes', async () => {
    const user = userEvent.setup()
    renderPage(
      <>
        {detail}
        <RefreshButton />
      </>,
      '/devices/ayn-odin-2',
    )
    await waitFor(() => expect(readDevice).toHaveBeenCalled())
    const { length } = readDevice.mock.calls

    await user.click(screen.getByRole('button', { name: 'Refresh' }))
    await waitFor(() => expect(readDevice.mock.calls.length).toBeGreaterThan(length))
  })
})
