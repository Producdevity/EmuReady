import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import {
  emulatorListInclude,
  emulatorReportsWhere,
  publicEmulatorCounts,
  emulatorDetailInclude,
  mobileEmulatorInclude,
  EMULATOR_DELETION_COUNTS,
  TRENDING_EMULATOR_SELECT,
} from '@/server/persistence/emulator.prisma'
import { ADMIN_REPORT_COUNTS } from '@/server/persistence/report-counts.prisma'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { buildSearchFilter } from '@/server/utils/query-builders'
import { rankByReports, pageByReports } from '@/server/utils/report-ranking'
import { reportCount } from '@/utils/report-count'
import { Prisma } from '@orm/client'
import { BaseRepository } from './base.repository'
import type { PaginationResult } from '@/schemas/pagination'

interface EmulatorFilters {
  search?: string | null
  limit: number
  offset?: number | null
  page?: number | null
  sortField?: string | null
  sortDirection?: Prisma.SortOrder | null
  systemId?: string | null
  verifiedDeveloperId?: string
  showNsfw?: boolean
  reportType?: ListingType
}

type DetailedEmulatorListItem = Prisma.EmulatorGetPayload<{
  include: ReturnType<typeof emulatorListInclude>
}>

type MinimalEmulatorListItem = Prisma.EmulatorGetPayload<{
  include: ReturnType<typeof mobileEmulatorInclude>
}>

type EmulatorListResponse<TEmulator> = Promise<{
  emulators: TEmulator[]
  pagination: PaginationResult
}>

type DetailedEmulatorDetail = Prisma.EmulatorGetPayload<{
  include: ReturnType<typeof emulatorDetailInclude>
}>

export class EmulatorsRepository extends BaseRepository {
  list(
    filters: EmulatorFilters,
    options?: { admin: true },
  ): EmulatorListResponse<DetailedEmulatorListItem>
  list(
    filters: EmulatorFilters,
    options: { minimal: true },
  ): EmulatorListResponse<MinimalEmulatorListItem>
  async list(
    filters: EmulatorFilters,
    options?: { minimal?: boolean; admin?: boolean },
  ): Promise<{
    emulators: DetailedEmulatorListItem[] | MinimalEmulatorListItem[]
    pagination: PaginationResult
  }> {
    const { search, systemId, sortField, sortDirection } = filters

    const where = this.buildWhereClause(search, systemId, options?.admin)
    if (filters.verifiedDeveloperId) {
      where.verifiedDevelopers = { some: { userId: filters.verifiedDeveloperId } }
    }
    const counts = options?.admin ? ADMIN_REPORT_COUNTS : publicEmulatorCounts(filters.showNsfw)
    Object.assign(where, emulatorReportsWhere(filters.reportType, counts))
    const resolved = resolvePagination(filters)
    const include = emulatorListInclude(counts)
    const load = (
      page: Pick<Prisma.EmulatorFindManyArgs, 'where' | 'orderBy' | 'take' | 'skip'>,
    ) =>
      options?.minimal
        ? this.prisma.emulator.findMany({
            ...page,
            include: mobileEmulatorInclude(filters.showNsfw),
          })
        : this.prisma.emulator.findMany({ ...page, include })
    if (sortField === 'listingCount') {
      const rows = await this.prisma.emulator.findMany({
        where,
        select: { id: true, _count: { select: counts } },
      })
      const page = await pageByReports(rows, sortDirection ?? this.sortOrder, resolved, (ids) =>
        load({ where: { AND: [where, { id: { in: ids } }] } }),
      )
      return { emulators: page.items, pagination: page.pagination }
    }
    const [total, emulators] = await Promise.all([
      this.prisma.emulator.count({ where }),
      load({
        where,
        orderBy: this.buildOrderBy(sortField, sortDirection),
        take: resolved.take,
        skip: resolved.skip,
      }),
    ])

    return { emulators, pagination: paginationResult(total, resolved) }
  }

  byId(id: string, options?: { showNsfw?: boolean }): Promise<DetailedEmulatorDetail | null>
  byId(
    id: string,
    options: { minimal: true; showNsfw?: boolean },
  ): Promise<MinimalEmulatorListItem | null>
  async byId(id: string, options?: { minimal?: boolean; showNsfw?: boolean }) {
    if (options?.minimal) {
      return this.prisma.emulator.findUnique({
        where: { id },
        include: mobileEmulatorInclude(options.showNsfw),
      })
    }

    return this.prisma.emulator.findUnique({
      where: { id },
      include: emulatorDetailInclude(options?.showNsfw),
    })
  }

  async create(data: Prisma.EmulatorCreateInput): Promise<{ id: string }> {
    const exists = await this.existsByName(data.name)
    if (exists) throw ResourceError.emulator.alreadyExists(data.name)

    return this.handleDatabaseOperation(
      () =>
        this.prisma.emulator.create({
          data,
          select: { id: true },
        }),
      'Emulator',
    )
  }

  async update(id: string, data: Prisma.EmulatorUpdateInput): Promise<void> {
    const emulator = await this.byId(id)
    if (!emulator) throw ResourceError.emulator.notFound()

    if (data.name && typeof data.name === 'string') {
      const exists = await this.existsByName(data.name, id)
      if (exists) throw ResourceError.emulator.alreadyExists(data.name)
    }

    await this.handleDatabaseOperation(
      () =>
        this.prisma.emulator.update({
          where: { id },
          data,
          select: { id: true },
        }),
      'Emulator',
    )
  }

  async reportCounts(id: string) {
    const emulator = await this.prisma.emulator.findUnique({
      where: { id },
      include: EMULATOR_DELETION_COUNTS,
    })

    if (!emulator) throw ResourceError.emulator.notFound()

    return emulator._count
  }
  async delete(id: string): Promise<void> {
    const totalListings = reportCount(await this.reportCounts(id))
    if (totalListings > 0) {
      throw ResourceError.emulator.inUse(totalListings)
    }

    await this.handleDatabaseOperation(
      () => this.prisma.emulator.delete({ where: { id } }),
      'Emulator',
    )
  }

  async stats(): Promise<{
    total: number
    withListings: number
    withSystems: number
  }> {
    const [total, withListings, withSystems] = await Promise.all([
      this.prisma.emulator.count(),
      this.prisma.emulator.count({
        where: { OR: [{ listings: { some: NOT_DELETED } }, { pcListings: { some: NOT_DELETED } }] },
      }),
      this.prisma.emulator.count({ where: { systems: { some: {} } } }),
    ])

    return {
      total,
      withListings,
      withSystems,
    }
  }

  private buildWhereClause(
    search?: string | null,
    systemId?: string | null,
    searchNameOnly = false,
  ): Prisma.EmulatorWhereInput {
    const clauses: Prisma.EmulatorWhereInput[] = []

    if (searchNameOnly) {
      const conditions = buildSearchFilter(search, ['name'])
      if (conditions) clauses.push({ OR: conditions })
    } else if (search) {
      clauses.push({
        OR: [
          { name: { contains: search, mode: this.mode } },
          { description: { contains: search, mode: this.mode } },
        ],
      })
    }

    if (systemId) clauses.push({ systems: { some: { id: systemId } } })

    if (clauses.length === 0) return {}
    if (clauses.length === 1) return clauses[0]

    return { AND: clauses }
  }

  private buildOrderBy(
    sortField?: string | null,
    sortDirection?: Prisma.SortOrder | null,
  ): Prisma.EmulatorOrderByWithRelationInput {
    const direction = sortDirection || this.sortOrder

    switch (sortField) {
      case 'name':
        return { name: direction }
      case 'systemCount':
        return { systems: { _count: direction } }
      default:
        return { name: this.sortOrder }
    }
  }

  async existsByName(name: string, excludeId?: string): Promise<boolean> {
    const emulator = await this.prisma.emulator.findFirst({
      where: {
        name: { equals: name, mode: this.mode },
        ...(excludeId && { id: { not: excludeId } }),
      },
    })
    return !!emulator
  }

  async updateSupportedSystems(emulatorId: string, systemIds: string[]): Promise<void> {
    await this.prisma.emulator.update({
      where: { id: emulatorId },
      data: { systems: { set: [] } },
    })

    await this.prisma.emulator.update({
      where: { id: emulatorId },
      data: { systems: { connect: systemIds.map((id) => ({ id })) } },
      select: { id: true },
    })
  }

  async getTrending(limit: number = 8) {
    const emulators = await this.prisma.emulator.findMany({
      select: TRENDING_EMULATOR_SELECT,
    })

    return rankByReports(emulators, Prisma.SortOrder.desc)
      .filter((row) => reportCount(row._count) > 0)
      .slice(0, limit)
      .map((emulator) => ({
        id: emulator.id,
        name: emulator.name,
        logo: emulator.logo,
        description: emulator.description,
        systems: emulator.systems.map((s) => s.name),
        _count: emulator._count,
        listingCount: reportCount(emulator._count),
      }))
  }
}
