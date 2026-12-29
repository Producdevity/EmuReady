import { startOfMonth, subDays } from 'date-fns'
import { LRUCache } from 'lru-cache'
import { CACHE_DURATIONS, HOME_PAGE_LIMITS } from '@/data/constants'
import { publicHandheldReportsWhere } from '@/features/reports/server/report-list-where'
import { ResourceError } from '@/lib/errors'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { idsByReportCount } from '@/server/utils/report-count-order'
import { inIdOrder } from '@/server/utils/report-ranking'
import { Prisma } from '@orm/client'
import { BaseRepository } from './base.repository'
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

function publicReportCount(showNsfw?: boolean) {
  return {
    select: { listings: { where: publicHandheldReportsWhere(showNsfw) } },
  } satisfies Prisma.DeviceInclude['_count']
}

function withPublicReportCount(showNsfw?: boolean) {
  return {
    ...DevicesRepository.includes.default,
    _count: publicReportCount(showNsfw),
  } satisfies Prisma.DeviceInclude
}

function forMobile(showNsfw?: boolean) {
  return {
    ...DevicesRepository.includes.limited,
    _count: publicReportCount(showNsfw),
  } satisfies Prisma.DeviceInclude
}

function summarySelection(showNsfw?: boolean) {
  return {
    id: true,
    modelName: true,
    brand: { select: { name: true } },
    soc: { select: { name: true } },
    _count: publicReportCount(showNsfw),
  } satisfies Prisma.DeviceSelect
}

type SummaryRecord = Prisma.DeviceGetPayload<{
  select: ReturnType<typeof summarySelection>
}>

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
      case 'brand':
      default:
        return [{ brand: { name: direction } }, { modelName: this.sortOrder }]
    }
  }

  async list(input: GetDevicesInput, showNsfw?: boolean) {
    const pagination = resolvePagination(input)
    const where = this.buildWhere(input)
    const include = withPublicReportCount(showNsfw)

    if (input.sortField === 'listings') {
      const ids = await this.idsByReportCount(where, input.sortDirection, showNsfw)
      const pageIds = ids.slice(pagination.skip, pagination.skip + pagination.take)
      const devices = await this.prisma.device.findMany({ where: { id: { in: pageIds } }, include })
      return {
        devices: inIdOrder(pageIds, devices),
        pagination: paginationResult(ids.length, pagination),
      }
    }

    const [total, devices] = await Promise.all([
      this.prisma.device.count({ where }),
      this.prisma.device.findMany({
        where,
        include,
        orderBy: this.buildOrderBy(input),
        skip: pagination.skip,
        take: pagination.take,
      }),
    ])

    return { devices, pagination: paginationResult(total, pagination) }
  }

  private async idsByReportCount(
    where: Prisma.DeviceWhereInput,
    direction: Prisma.SortOrder | null | undefined,
    showNsfw?: boolean,
  ) {
    const [devices, counts] = await Promise.all([
      this.prisma.device.findMany({
        where,
        select: { id: true },
        orderBy: [{ brand: { name: this.sortOrder } }, { modelName: this.sortOrder }],
      }),
      this.reportCounts(publicHandheldReportsWhere(showNsfw)),
    ])
    return idsByReportCount(
      devices.map(({ id }) => ({ id, count: counts.get(id) ?? 0 })),
      direction ?? this.sortOrder,
    )
  }

  private async reportCounts(where: Prisma.ListingWhereInput) {
    const reports = await this.prisma.listing.groupBy({
      by: ['deviceId'],
      where,
      _count: { _all: true },
    })
    return new Map(reports.map((group) => [group.deviceId, group._count._all]))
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

  async byIdWithCounts(id: string, showNsfw?: boolean) {
    return this.prisma.device.findUnique({
      where: { id },
      include: withPublicReportCount(showNsfw),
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
    showNsfw?: boolean,
  ): Promise<{
    devices: MobileDeviceSummary[]
    pagination: PaginationResult
  }> {
    const pagination = resolvePagination(filters)

    const where = this.buildWhere(filters)

    const [devices, total] = await Promise.all([
      this.prisma.device.findMany({
        where,
        select: summarySelection(showNsfw),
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

  async listSummaries(ids: string[], showNsfw?: boolean): Promise<MobileDeviceSummary[]> {
    const devices = await this.prisma.device.findMany({
      where: { id: { in: ids } },
      select: summarySelection(showNsfw),
    })
    return devices.map(toSummary).sort((a, b) => b.listingsCount - a.listingsCount)
  }

  async byIdMobile(
    id: string,
    showNsfw?: boolean,
  ): Promise<Prisma.DeviceGetPayload<{ include: ReturnType<typeof forMobile> }> | null> {
    return this.prisma.device.findUnique({
      where: { id },
      include: forMobile(showNsfw),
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

  private resolveTimeRange(timeRange: keyof TrendingDevicesSummary): Date | undefined {
    if (timeRange === 'allTime') return undefined

    const now = new Date()

    if (timeRange === 'thisWeek') return subDays(now, 7)

    return startOfMonth(now)
  }

  async getTrendingDevices(
    limit: number = HOME_PAGE_LIMITS.TRENDING_DEVICES,
    options: { since?: Date; showNsfw?: boolean } = {},
  ): Promise<TrendingDevice[]> {
    const counts = await this.reportCounts({
      ...publicHandheldReportsWhere(options.showNsfw),
      createdAt: { gte: options.since },
    })
    const devices = await this.prisma.device.findMany({
      where: { id: { in: [...counts.keys()] } },
      select: DevicesRepository.selects.trending,
      orderBy: [{ brand: { name: this.sortOrder } }, { modelName: this.sortOrder }],
    })
    const trending = devices.map(({ id, modelName, brand, soc }) => ({
      id,
      modelName,
      brandName: brand.name,
      brandId: brand.id,
      socName: soc?.name ?? null,
      recentListingCount: counts.get(id) ?? 0,
    }))
    return trending.toSorted((a, b) => b.recentListingCount - a.recentListingCount).slice(0, limit)
  }

  async getTrendingDevicesSummary(
    limit: number = HOME_PAGE_LIMITS.TRENDING_DEVICES,
    showNsfw = false,
  ): Promise<TrendingDevicesSummary> {
    const cacheKey = `limit:${limit}:adult:${showNsfw}`
    const cached = trendingDevicesSummaryCache.get(cacheKey)
    if (cached) return cached

    const [allTime, thisMonth, thisWeek] = await Promise.all(
      (['allTime', 'thisMonth', 'thisWeek'] as const).map((range) =>
        this.getTrendingDevices(limit, { since: this.resolveTimeRange(range), showNsfw }),
      ),
    )

    const summary = { allTime, thisMonth, thisWeek }
    trendingDevicesSummaryCache.set(cacheKey, summary)
    return summary
  }
}
