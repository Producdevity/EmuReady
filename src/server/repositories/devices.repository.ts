import { startOfMonth, subDays } from 'date-fns'
import { LRUCache } from 'lru-cache'
import { CACHE_DURATIONS, HOME_PAGE_LIMITS } from '@/data/constants'
import { ResourceError } from '@/lib/errors'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { Prisma, ApprovalStatus } from '@orm/client'
import { getTrendingDevices } from '@orm/sql'
import { BaseRepository } from './base.repository'
import type { TimeRangeId } from '@/app/home/components/TimeRangeTabs'
import type {
  TrendingDevice,
  TrendingDevicesSummary,
  GetDevicesInput,
  GetDeviceOptionsInput,
  CreateDeviceInput,
  MobileDeviceSummary,
  UpdateDeviceInput,
  GetDevicesByIdsInput,
} from '@/schemas/device'
import type { PaginationResult } from '@/schemas/pagination'

const trendingDevicesSummaryCache = new LRUCache<string, TrendingDevicesSummary>({
  ttl: CACHE_DURATIONS.LOOKUP,
  max: 20,
})

const BRAND_SELECTION = {
  select: { id: true, name: true, createdAt: true },
} satisfies Prisma.DeviceInclude['brand']

const SOC_SELECTION = {
  select: {
    id: true,
    name: true,
    manufacturer: true,
    architecture: true,
    processNode: true,
    cpuCores: true,
    gpuModel: true,
    createdAt: true,
  },
} satisfies Prisma.DeviceInclude['soc']

const SUMMARY_SELECTION = {
  id: true,
  modelName: true,
  brand: { select: { name: true } },
  soc: { select: { name: true } },
  _count: {
    select: { listings: { where: { status: ApprovalStatus.APPROVED, ...NOT_DELETED } } },
  },
} satisfies Prisma.DeviceSelect

type SummaryRecord = Prisma.DeviceGetPayload<{ select: typeof SUMMARY_SELECTION }>

function toSummary(device: SummaryRecord): MobileDeviceSummary {
  return {
    id: device.id,
    modelName: device.modelName,
    brandName: device.brand.name,
    socName: device.soc?.name ?? null,
    listingsCount: device._count.listings,
  }
}

export class DevicesRepository extends BaseRepository {
  static readonly includes = {
    default: {
      brand: BRAND_SELECTION,
      soc: SOC_SELECTION,
    } satisfies Prisma.DeviceInclude,

    limited: {
      brand: { select: { id: true, name: true } },
      soc: { select: { id: true, name: true, manufacturer: true } },
    } satisfies Prisma.DeviceInclude,

    withCounts: {
      brand: BRAND_SELECTION,
      soc: SOC_SELECTION,
      _count: { select: { listings: { where: NOT_DELETED } } },
    } satisfies Prisma.DeviceInclude,

    forMobile: {
      brand: { select: { id: true, name: true } },
      soc: { select: { id: true, name: true, manufacturer: true } },
      _count: { select: { listings: { where: NOT_DELETED } } },
    } satisfies Prisma.DeviceInclude,
  } as const

  static readonly selects = {
    trending: {
      id: true,
      modelName: true,
      brand: { select: { id: true, name: true } },
      soc: { select: { id: true, name: true, manufacturer: true } },
    } satisfies Prisma.DeviceSelect,

    option: {
      id: true,
      modelName: true,
      brand: { select: { id: true, name: true } },
      soc: { select: { id: true, name: true, manufacturer: true } },
    } satisfies Prisma.DeviceSelect,
  } as const

  async byId(id: string): Promise<Prisma.DeviceGetPayload<{
    include: typeof DevicesRepository.includes.default
  }> | null> {
    return this.prisma.device.findUnique({
      where: { id },
      include: DevicesRepository.includes.default,
    })
  }

  async listByIds(ids: GetDevicesByIdsInput['ids']) {
    if (ids.length === 0) return []
    return this.prisma.device.findMany({
      where: { id: { in: ids } },
      include: DevicesRepository.includes.limited,
    })
  }

  async create(data: CreateDeviceInput): Promise<{ id: string }> {
    const exists = await this.existsByModelAndBrand(data.modelName, data.brandId)
    if (exists) throw ResourceError.device.alreadyExists(data.modelName)

    const brand = await this.prisma.deviceBrand.findUnique({ where: { id: data.brandId } })
    if (!brand) throw ResourceError.deviceBrand.notFound()

    if (data.socId) {
      const soc = await this.prisma.soC.findUnique({ where: { id: data.socId } })
      if (!soc) throw ResourceError.soc.notFound()
    }

    return this.handleDatabaseOperation(
      () =>
        this.prisma.device.create({
          data: { ...data, socId: data.socId ?? null },
          select: { id: true },
        }),
      'Device',
    )
  }

  async update(id: string, data: Partial<UpdateDeviceInput>): Promise<void> {
    const device = await this.byId(id)
    if (!device) throw ResourceError.device.notFound()

    if (data.modelName || data.brandId) {
      const modelName = data.modelName ?? device.modelName
      const brandId = data.brandId ?? device.brandId
      const exists = await this.existsByModelAndBrand(modelName, brandId)
      if (exists && exists !== id) throw ResourceError.device.alreadyExists(modelName)
    }

    if (data.brandId) {
      const brand = await this.prisma.deviceBrand.findUnique({ where: { id: data.brandId } })
      if (!brand) throw ResourceError.deviceBrand.notFound()
    }

    if (data.socId) {
      const soc = await this.prisma.soC.findUnique({ where: { id: data.socId } })
      if (!soc) throw ResourceError.soc.notFound()
    }

    await this.handleDatabaseOperation(
      () =>
        this.prisma.device.update({
          where: { id },
          data: { ...data, socId: data.socId ?? undefined },
          select: { id: true },
        }),
      'Device',
    )
  }

  async delete(id: string): Promise<void> {
    const device = await this.prisma.device.findUnique({
      where: { id },
      select: { _count: { select: { listings: true } } },
    })

    if (!device) throw ResourceError.device.notFound()
    if (device._count.listings > 0) {
      throw ResourceError.device.inUse(device._count.listings)
    }

    await this.handleDatabaseOperation(() => this.prisma.device.delete({ where: { id } }), 'Device')
  }

  private buildWhere(
    input: Pick<GetDevicesInput, 'brandId' | 'socId' | 'search'>,
  ): Prisma.DeviceWhereInput {
    const where: Prisma.DeviceWhereInput = {}

    if (input.brandId) where.brandId = input.brandId
    if (input.socId) where.socId = input.socId
    if (input.search) {
      const searchWords = input.search.trim().split(/\s+/).filter(Boolean)

      if (searchWords.length > 0) {
        where.AND = searchWords.map((word) => ({
          OR: [
            { modelName: { contains: word, mode: this.mode } },
            { brand: { name: { contains: word, mode: this.mode } } },
          ],
        }))
      }
    }

    return where
  }

  private buildOrderBy(input: GetDevicesInput): Prisma.DeviceOrderByWithRelationInput[] {
    const direction = input.sortDirection ?? this.sortOrder

    switch (input.sortField) {
      case 'modelName':
        return [{ modelName: direction }]
      case 'soc':
        return [{ soc: { name: direction } }, { brand: { name: this.sortOrder } }]
      case 'listings':
        return [{ listings: { _count: direction } }, { brand: { name: this.sortOrder } }]
      case 'brand':
      default:
        return [{ brand: { name: direction } }, { modelName: this.sortOrder }]
    }
  }

  async list(input: GetDevicesInput): Promise<{
    devices: Prisma.DeviceGetPayload<{ include: typeof DevicesRepository.includes.withCounts }>[]
    pagination: PaginationResult
  }> {
    const pagination = resolvePagination(input)

    const where = this.buildWhere(input)
    const orderBy = this.buildOrderBy(input)

    const [total, devices] = await Promise.all([
      this.prisma.device.count({ where }),
      this.prisma.device.findMany({
        where,
        include: DevicesRepository.includes.withCounts,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
      }),
    ])

    return { devices, pagination: paginationResult(total, pagination) }
  }

  async options(input: GetDeviceOptionsInput): Promise<{
    devices: Prisma.DeviceGetPayload<{ select: typeof DevicesRepository.selects.option }>[]
    hasMore: boolean
  }> {
    const { limit, offset } = input
    const devices = await this.prisma.device.findMany({
      where: this.buildWhere(input),
      select: DevicesRepository.selects.option,
      orderBy: [{ brand: { name: this.sortOrder } }, { modelName: this.sortOrder }],
      skip: offset,
      take: limit + 1,
    })

    return {
      devices: devices.slice(0, limit),
      hasMore: devices.length > limit,
    }
  }

  async existsByModelAndBrand(modelName: string, brandId: string): Promise<boolean | string> {
    const device = await this.prisma.device.findFirst({
      where: { modelName, brandId },
      select: { id: true },
    })
    return device ? device.id : false
  }

  async byIdWithCounts(id: string): Promise<Prisma.DeviceGetPayload<{
    include: typeof DevicesRepository.includes.withCounts
  }> | null> {
    return this.prisma.device.findUnique({
      where: { id },
      include: DevicesRepository.includes.withCounts,
    })
  }

  async findUnique(
    modelName: string,
    brandId: string,
  ): Promise<Prisma.DeviceGetPayload<{
    include: typeof DevicesRepository.includes.default
  }> | null> {
    return this.prisma.device.findFirst({
      where: { modelName, brandId },
      include: DevicesRepository.includes.default,
    })
  }

  async findByModelAndBrandName(
    modelName: string,
    brandName: string,
  ): Promise<Prisma.DeviceGetPayload<{
    include: typeof DevicesRepository.includes.default
  }> | null> {
    return this.prisma.device.findFirst({
      where: {
        modelName: { equals: modelName, mode: this.mode },
        brand: { name: { equals: brandName, mode: this.mode } },
      },
      include: DevicesRepository.includes.default,
    })
  }

  async listMobile(
    filters: Pick<GetDevicesInput, 'brandId' | 'search' | 'page' | 'limit'>,
  ): Promise<{
    devices: MobileDeviceSummary[]
    pagination: PaginationResult
  }> {
    const pagination = resolvePagination(filters)

    const where = this.buildWhere(filters)

    const [devices, total] = await Promise.all([
      this.prisma.device.findMany({
        where,
        select: SUMMARY_SELECTION,
        orderBy: [
          { listings: { _count: Prisma.SortOrder.desc } },
          { brand: { name: this.sortOrder } },
          { modelName: this.sortOrder },
        ],
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.device.count({ where }),
    ])

    return {
      devices: devices.map(toSummary),
      pagination: paginationResult(total, pagination),
    }
  }

  async listNames(): Promise<Pick<MobileDeviceSummary, 'id' | 'brandName' | 'modelName'>[]> {
    const devices = await this.prisma.device.findMany({
      select: { id: true, modelName: true, brand: { select: { name: true } } },
      orderBy: { modelName: this.sortOrder },
    })
    return devices.map(({ id, modelName, brand }) => ({ id, modelName, brandName: brand.name }))
  }

  async listSummaries(ids: string[]): Promise<MobileDeviceSummary[]> {
    const devices = await this.prisma.device.findMany({
      where: { id: { in: ids } },
      select: SUMMARY_SELECTION,
    })
    return devices.map(toSummary).sort((a, b) => b.listingsCount - a.listingsCount)
  }

  async byIdMobile(id: string): Promise<Prisma.DeviceGetPayload<{
    include: typeof DevicesRepository.includes.forMobile
  }> | null> {
    return this.prisma.device.findUnique({
      where: { id },
      include: DevicesRepository.includes.forMobile,
    })
  }

  async stats(): Promise<{
    total: number
    withListings: number
    withoutListings: number
  }> {
    const [withListings, withoutListings] = await Promise.all([
      this.prisma.device.count({ where: { listings: { some: NOT_DELETED } } }),
      this.prisma.device.count({ where: { listings: { none: NOT_DELETED } } }),
    ])

    return {
      total: withListings + withoutListings,
      withListings,
      withoutListings,
    }
  }

  private resolveTimeRange(timeRange: TimeRangeId): Date | undefined {
    if (timeRange === 'allTime') return undefined

    const now = new Date()

    if (timeRange === 'thisWeek') return subDays(now, 7)

    return startOfMonth(now)
  }

  async getTrendingDevices(
    limit: number = HOME_PAGE_LIMITS.TRENDING_DEVICES,
    sinceDate?: Date,
  ): Promise<TrendingDevice[]> {
    const results = await this.prisma.$queryRawTyped(getTrendingDevices(sinceDate ?? null, limit))

    return results.map((row) => ({
      id: row.id,
      modelName: row.modelName,
      brandName: row.brandName,
      brandId: row.brandId,
      // socManufacturer/socName can be null from LEFT JOIN (TypedSQL infers non-null from column type)
      socName: row.socManufacturer && row.socName ? `${row.socManufacturer} ${row.socName}` : null,
      recentListingCount: row.listingCount ?? 0,
    }))
  }

  async getTrendingDevicesSummary(
    limit: number = HOME_PAGE_LIMITS.TRENDING_DEVICES,
  ): Promise<TrendingDevicesSummary> {
    const cacheKey = `limit:${limit}`
    const cached = trendingDevicesSummaryCache.get(cacheKey)
    if (cached) return cached

    const timeRanges: TimeRangeId[] = ['allTime', 'thisMonth', 'thisWeek']

    const results = await Promise.all(
      timeRanges.map((range) => this.getTrendingDevices(limit, this.resolveTimeRange(range))),
    )
    const [allTime, thisMonth, thisWeek] = results

    const summary = { allTime, thisMonth, thisWeek }
    trendingDevicesSummaryCache.set(cacheKey, summary)
    return summary
  }
}
