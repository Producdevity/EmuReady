import { headers } from 'next/headers'
import {
  readFilters,
  readOldRatingIds,
} from '@/features/reports/browse/shared/address/filter-address'
import {
  readGameList,
  readGamesType,
  readReportList,
} from '@/features/reports/browse/shared/address/list-address'
import {
  type FirstGamesPage,
  type FirstReportsPage,
  getGamesInput,
  getReportsInput,
} from '@/features/reports/browse/shared/list-inputs'
import { REPORTS_PER_PAGE_OPTIONS } from '@/features/reports/browse/shared/report-browse.schemas'
import {
  getDeviceListInput,
  readDeviceList,
} from '@/features/reports/hardware-results/shared/device-list-address'
import { logger } from '@/lib/logger'
import { readSentSession } from '@/lib/sent-session'
import { type ListingType } from '@/schemas/common'
import { appRouter } from '@/server/api/root'
import { prisma } from '@/server/db'
import {
  type FirstDevicePage,
  type FirstDevicesPage,
  type FirstEmulatorPage,
  type FirstEmulatorsPage,
} from '@/types/first-pages'

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** The page holds its filters back for the rows, so a slow answer is left to the browser. */
const LONGEST_WAIT_MS = 500

const NO_SEARCH_PARAMS: SearchParams = Promise.resolve({})

/** The API without a session, as a visitor calls it. */
function visitorApi() {
  return appRouter.createCaller({ session: null, prisma, headers: new Headers() })
}

/** The first rows of Games for a visitor, or `null` when the browser has to ask for them. */
export function getFirstGames(searchParams: SearchParams): Promise<FirstGamesPage | null> {
  return getFirstPage(searchParams, async (params) => {
    const api = visitorApi()
    const filters = { ...readFilters(params, readGamesType(params)), searchTitles: true }
    const input = getGamesInput(filters, readGameList(params), [])
    const [data, scales] = await Promise.all([
      api.reportBrowse.games(input),
      api.performanceScales.get(),
    ])
    return { input, data, scales }
  })
}

/** The first rows of Handheld Reports or PC Reports for a visitor, or `null`. */
export function getFirstReports(
  type: ListingType,
  searchParams: SearchParams,
): Promise<FirstReportsPage | null> {
  return getFirstPage(searchParams, async (params) => {
    const input = getReportsInput(
      readFilters(params, type),
      readReportList(params, REPORTS_PER_PAGE_OPTIONS[0]),
    )
    return { input, data: await visitorApi().reportBrowse.reports(input) }
  })
}

/** The ranking of the emulators over all devices, or `null`. */
export function getFirstEmulators(searchParams: SearchParams): Promise<FirstEmulatorsPage | null> {
  return getFirstPage(searchParams, async () => {
    const input = {}
    return { input, data: await visitorApi().hardwareResults.emulators(input) }
  })
}

/** What the page of an emulator shows a visitor without a device, or `null`. */
export function getFirstEmulator(emulatorId: string): Promise<FirstEmulatorPage | null> {
  return getFirstPage(NO_SEARCH_PARAMS, async () => {
    const api = visitorApi()
    const input = { emulatorId }
    const [results, scales] = await Promise.all([
      api.hardwareResults.emulator(input),
      api.performanceScales.get(),
    ])
    return { input, results, scales }
  })
}

/** The first devices and the list of brands or chips beside them, or `null`. */
export function getFirstDevices(searchParams: SearchParams): Promise<FirstDevicesPage | null> {
  return getFirstPage(searchParams, async (params) => {
    const api = visitorApi()
    const address = readDeviceList(params)
    const input = getDeviceListInput(address)
    const [data, groups, scales] = await Promise.all([
      api.hardwareResults.devices(input),
      api.hardwareResults.deviceGroups({ by: address.grouping }),
      api.performanceScales.get(),
    ])
    return { input, data, grouping: address.grouping, groups, scales }
  })
}

/** What the page of a device shows a visitor, or `null`. */
export function getFirstDevice(device: string): Promise<FirstDevicePage | null> {
  return getFirstPage(NO_SEARCH_PARAMS, async () => {
    const api = visitorApi()
    const input = { device }
    const [results, scales] = await Promise.all([
      api.hardwareResults.device(input),
      api.performanceScales.get(),
    ])
    return { input, results, scales }
  })
}

async function getFirstPage<Page>(
  searchParams: SearchParams,
  load: (params: URLSearchParams) => Promise<Page>,
): Promise<Page | null> {
  if (!isVisitorOpeningPage(await headers())) return null
  const params = toUrlSearchParams(await searchParams)
  if (readOldRatingIds(params).length > 0) return null

  const page = load(params).catch((error: unknown) => {
    logger.error('The first rows of a list could not be loaded', error)
    return null
  })
  const { promise: timeout, resolve } = Promise.withResolvers<null>()
  const timer = setTimeout(resolve, LONGEST_WAIT_MS, null)
  return Promise.race([page, timeout]).finally(() => clearTimeout(timer))
}

/** Links inside the site fetch the page and load the rows themselves. */
function isVisitorOpeningPage(requestHeaders: Headers): boolean {
  return (
    requestHeaders.get('sec-fetch-mode') === 'navigate' &&
    readSentSession(requestHeaders.get('cookie') ?? '') === null
  )
}

function toUrlSearchParams(values: Awaited<SearchParams>): URLSearchParams {
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(values)) {
    for (const item of [value ?? []].flat()) params.append(name, item)
  }
  return params
}
