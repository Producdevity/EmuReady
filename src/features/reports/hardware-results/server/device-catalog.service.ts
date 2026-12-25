import {
  type DeviceGrouping,
  type DeviceGroups,
  type DeviceList,
  type DeviceListInput,
  DEVICES_PER_PAGE,
} from '@/features/reports/hardware-results/shared/hardware-results.schemas'
import { addRating, noRatings, totalOf } from '@/features/reports/server/rating-counts'
import { type RatingCounts } from '@/features/reports/shared/rating-counts.schemas'
import { deviceCatalogCache } from '@/server/utils/cache/instances'
import { paginate } from '@/server/utils/pagination'
import { findByAddress, withAddresses } from '@/utils/catalog-address'
import { brandedName } from '@/utils/hardware-label'
import { normalizeString } from '@/utils/text'
import { toDeviceCard, toDeviceGroup } from './device-catalog.mapper'
import {
  type CatalogChip,
  type CatalogDevice,
  type CatalogGroup,
  type DeviceCatalog,
} from './device-catalog.types'
import { type DeviceTally, type HardwareResultsRepository } from './hardware-results.repository'
import { type HardwareDevice } from './persistence/hardware-results.prisma'

export class DeviceCatalogService {
  constructor(
    private readonly repository: Pick<HardwareResultsRepository, 'devices' | 'countByDevice'>,
  ) {}

  async read(showNsfw: boolean): Promise<DeviceCatalog> {
    const key = String(showNsfw)
    const cached = deviceCatalogCache.get(key)
    if (cached) return cached

    const [devices, tallies] = await Promise.all([
      this.repository.devices(),
      this.repository.countByDevice(showNsfw),
    ])
    const catalog = buildCatalog(devices, tallies)
    deviceCatalogCache.set(key, catalog)
    return catalog
  }

  async groups(by: DeviceGrouping, showNsfw: boolean): Promise<DeviceGroups> {
    const { devices, brands, chips } = await this.read(showNsfw)
    return {
      deviceCount: devices.length,
      ratedDeviceCount: devices.filter(hasReports).length,
      brandCount: brands.length,
      groups: (by === 'brand' ? brands : chips).map(toDeviceGroup),
    }
  }

  async list(input: DeviceListInput, showNsfw: boolean): Promise<DeviceList> {
    const catalog = await this.read(showNsfw)
    const brand = input.brand ? findByAddress(catalog.brands, input.brand) : null
    const chip = input.chip ? findByAddress(catalog.chips, input.chip) : null
    const found = findDevices(catalog, { ...input, brand, chip })
    const devices = input.order === 'name' ? found.toSorted(byName) : found
    const pagination = paginate({
      total: devices.length,
      page: input.page,
      limit: DEVICES_PER_PAGE,
    })
    return {
      devices: devices
        .slice(pagination.offset, pagination.offset + pagination.limit)
        .map(toDeviceCard),
      reportCount: devices.reduce((total, device) => total + device.reportCount, 0),
      brand: brand && toDeviceGroup(brand),
      chip,
      pagination,
    }
  }
}

interface DeviceSearch extends Omit<DeviceListInput, 'brand' | 'chip'> {
  brand: CatalogGroup | null
  chip: CatalogChip | null
}

function findDevices({ devices }: DeviceCatalog, search: DeviceSearch): CatalogDevice[] {
  const words = normalizeString(search.search ?? '')
    .split(/\s+/)
    .filter(Boolean)
  if (words.length > 0) {
    return devices.filter(({ searchText }) => {
      const joined = searchText.replaceAll(' ', '')
      return words.every((word) => searchText.includes(word) || joined.includes(word))
    })
  }
  const { brand, chip } = search
  if (chip) return devices.filter((device) => device.chip?.id === chip.id)
  if (brand) return devices.filter((device) => device.brand.id === brand.id)
  return search.order === 'name' ? devices : devices.filter(hasReports)
}

function hasReports(device: CatalogDevice): boolean {
  return device.reportCount > 0
}

function byName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' })
}

function byReports(a: CatalogCount, b: CatalogCount): number {
  return b.reportCount - a.reportCount || byName(a, b)
}

interface CatalogCount {
  name: string
  reportCount: number
}

function buildCatalog(rows: HardwareDevice[], tallies: DeviceTally[]): DeviceCatalog {
  const ratingsById = new Map<string, RatingCounts>()
  for (const tally of tallies) {
    const ratings = ratingsById.get(tally.deviceId) ?? noRatings()
    addRating(ratings, tally.rank, tally.count)
    ratingsById.set(tally.deviceId, ratings)
  }

  const brandRows = new Map(rows.map(({ brand }) => [brand.id, brand]))
  const brands = withAddresses<CatalogCount & { id: string; deviceCount: number }>(
    [...brandRows.values()].map((brand) => ({ ...brand, deviceCount: 0, reportCount: 0 })),
  )
  const chipRows = new Map(rows.flatMap(({ soc }) => (soc ? [[soc.id, soc] as const] : [])))
  const chips: CatalogChip[] = withAddresses(
    [...chipRows.values()].map((soc) => ({
      id: soc.id,
      name: soc.name,
      maker: soc.manufacturer,
      architecture: soc.architecture,
      process: soc.processNode,
      graphics: soc.gpuModel,
      deviceCount: 0,
      reportCount: 0,
      ratings: noRatings(),
    })),
  )
  const brandById = new Map(brands.map((brand) => [brand.id, brand]))
  const chipById = new Map(chips.map((chip) => [chip.id, chip]))

  const named = withAddresses(rows.map((row) => ({ ...row, name: brandedName(row) })))
  const devices = named.flatMap((row): CatalogDevice[] => {
    const brand = brandById.get(row.brand.id)
    if (!brand) return []
    const chip = (row.soc && chipById.get(row.soc.id)) ?? null
    const ratings = ratingsById.get(row.id) ?? noRatings()
    const reportCount = totalOf(ratings)

    brand.deviceCount += 1
    brand.reportCount += reportCount
    if (chip) {
      chip.deviceCount += 1
      chip.reportCount += reportCount
      ratings.forEach((count, index) => addRating(chip.ratings, index + 1, count))
    }
    const { id, name, address, modelName } = row
    const searchText = normalizeString(chip ? `${name} ${chip.name}` : name)
    return [{ id, name, address, modelName, brand, chip, ratings, reportCount, searchText }]
  })

  return {
    devices: devices.toSorted(byReports),
    brands: brands.toSorted(byReports),
    chips: chips.toSorted(byReports),
  }
}
