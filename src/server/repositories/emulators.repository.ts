import { publicHandheldReportsWhere } from '@/features/reports/server/report-list-where'
import { ResourceError } from '@/lib/errors'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.prisma'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { buildSearchFilter } from '@/server/utils/query-builders'
import { idsByReportCount, inIdOrder } from '@/server/utils/report-count-order'
import { ApprovalStatus, Prisma } from '@orm/client'
import { BaseRepository } from './base.repository'
import type { PaginationResult } from '@/schemas/pagination'

export interface EmulatorFilters {
  search?: string | null
  limit: number
  offset?: number | null
  page?: number | null
  sortField?: string | null
  sortDirection?: Prisma.SortOrder | null
  systemId?: string | null
  verifiedDeveloperId?: string
  hasPcReports?: boolean
  searchNameOnly?: boolean
  showNsfw?: boolean
}

type DetailedEmulatorListItem = Prisma.EmulatorGetPayload<{
  include: ReturnType<typeof withDevelopersAndCounts>
}>

type MinimalEmulatorListItem = Prisma.EmulatorGetPayload<{
  include: typeof EmulatorsRepository.includes.minimal
}>

type EmulatorListResponse<TEmulator> = Promise<{
  emulators: TEmulator[]
  pagination: PaginationResult
}>

type DetailedEmulatorDetail = Prisma.EmulatorGetPayload<{
  include: ReturnType<typeof withDetail>
}>

type MinimalEmulatorDetail = Prisma.EmulatorGetPayload<{
  include: typeof EmulatorsRepository.includes.minimal
}>

const APPROVED_REPORTS = {
  status: ApprovalStatus.APPROVED,
  ...NOT_DELETED,
} satisfies Prisma.ListingWhereInput

function withDevelopersAndCounts(showNsfw?: boolean) {
  return {
    ...EmulatorsRepository.includes.withDevelopers,
    _count: {
      select: { listings: { where: publicHandheldReportsWhere(showNsfw) }, systems: true },
    },
  } satisfies Prisma.EmulatorInclude
}

function withDetail(showNsfw?: boolean) {
  return {
    ...EmulatorsRepository.includes.withDevelopers,
    ...EmulatorsRepository.includes.withCustomFields,
    _count: {
      select: {
        listings: { where: publicHandheldReportsWhere(showNsfw) },
        systems: true,
        customFieldDefinitions: true,
      },
    },
  } satisfies Prisma.EmulatorInclude
}

export class EmulatorsRepository extends BaseRepository {
  private static readonly SYSTEM_SELECTION = {
    select: { id: true, name: true, key: true },
  } as const

  private static readonly VERIFIED_DEVELOPER_SELECTION = {
    select: {
      id: true,
      userId: true,
      emulatorId: true,
      verifiedAt: true,
      user: { select: USER_PUBLIC_IDENTITY_SELECT },
    },
  } as const

  static readonly includes = {
    default: {
      systems: EmulatorsRepository.SYSTEM_SELECTION,
    } satisfies Prisma.EmulatorInclude,

    withCustomFields: {
      systems: EmulatorsRepository.SYSTEM_SELECTION,
      customFieldDefinitions: {
        orderBy: { displayOrder: Prisma.SortOrder.asc },
      },
    } satisfies Prisma.EmulatorInclude,

    withDevelopers: {
      systems: EmulatorsRepository.SYSTEM_SELECTION,
      verifiedDevelopers: EmulatorsRepository.VERIFIED_DEVELOPER_SELECTION,
    } satisfies Prisma.EmulatorInclude,

    minimal: {
      systems: EmulatorsRepository.SYSTEM_SELECTION,
      _count: {
        select: {
          listings: { where: APPROVED_REPORTS },
        },
      },
    } satisfies Prisma.EmulatorInclude,

    forDeletion: {
      _count: { select: { listings: true, pcListings: true } },
    } satisfies Prisma.EmulatorInclude,
  } as const

  static readonly selects = {
    trending: {
      id: true,
      name: true,
      logo: true,
      description: true,
      systems: {
        select: {
          name: true,
        },
      },
    } satisfies Prisma.EmulatorSelect,
  } as const

  list(filters: EmulatorFilters): EmulatorListResponse<DetailedEmulatorListItem>
  list(
    filters: EmulatorFilters,
    options: { minimal: true },
  ): EmulatorListResponse<MinimalEmulatorListItem>
  async list(
    filters: EmulatorFilters,
    options?: { minimal?: boolean },
  ): Promise<{
    emulators: DetailedEmulatorListItem[] | MinimalEmulatorListItem[]
    pagination: PaginationResult
  }> {
    const { search, systemId, sortField, sortDirection } = filters

    const where = this.buildWhereClause(search, systemId, filters.searchNameOnly)
    if (filters.verifiedDeveloperId) {
      where.verifiedDevelopers = { some: { userId: filters.verifiedDeveloperId } }
    }
    if (filters.hasPcReports) {
      where.pcListings = { some: APPROVED_REPORTS }
    }
    const resolved = resolvePagination(filters)
    const { skip, take } = resolved
    const rankedIds =
      sortField === 'listingCount' &&
      (await this.idsByReportCount(
        where,
        options?.minimal ? APPROVED_REPORTS : publicHandheldReportsWhere(filters.showNsfw),
        sortDirection,
      ))
    const pageIds = rankedIds && rankedIds.slice(skip, skip + take)
    const page: Pick<Prisma.EmulatorFindManyArgs, 'where' | 'orderBy' | 'skip' | 'take'> = pageIds
      ? { where: { id: { in: pageIds } } }
      : { where, orderBy: this.buildOrderBy(sortField, sortDirection), skip, take }

    const [total, emulators] = await Promise.all([
      rankedIds ? rankedIds.length : this.prisma.emulator.count({ where }),
      options?.minimal
        ? this.prisma.emulator.findMany({
            ...page,
            include: EmulatorsRepository.includes.minimal,
          })
        : this.prisma.emulator.findMany({
            ...page,
            include: withDevelopersAndCounts(filters.showNsfw),
          }),
    ])

    return {
      emulators: pageIds ? inIdOrder<(typeof emulators)[number]>(emulators, pageIds) : emulators,
      pagination: paginationResult(total, resolved),
    }
  }

  byId(id: string, options?: { showNsfw?: boolean }): Promise<DetailedEmulatorDetail | null>
  byId(id: string, options: { minimal: true }): Promise<MinimalEmulatorDetail | null>
  async byId(id: string, options?: { minimal?: boolean; showNsfw?: boolean }) {
    if (options?.minimal) {
      return this.prisma.emulator.findUnique({
        where: { id },
        include: EmulatorsRepository.includes.minimal,
      })
    }

    return this.prisma.emulator.findUnique({
      where: { id },
      include: withDetail(options?.showNsfw),
    })
  }

  async create(data: Prisma.EmulatorCreateInput): Promise<{ id: string }> {
    const exists = await this.existsByName(data.name as string)
    if (exists) throw ResourceError.emulator.alreadyExists(data.name as string)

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

  async delete(id: string): Promise<void> {
    const emulator = await this.prisma.emulator.findUnique({
      where: { id },
      include: EmulatorsRepository.includes.forDeletion,
    })

    if (!emulator) throw ResourceError.emulator.notFound()

    const totalListings = emulator._count.listings + emulator._count.pcListings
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
      this.prisma.emulator.count({ where: { listings: { some: NOT_DELETED } } }),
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

  private async idsByReportCount(
    where: Prisma.EmulatorWhereInput,
    reportsWhere: Prisma.ListingWhereInput,
    sortDirection?: Prisma.SortOrder | null,
  ) {
    const [emulators, reports] = await Promise.all([
      this.prisma.emulator.findMany({
        where,
        select: { id: true },
        orderBy: { name: this.sortOrder },
      }),
      this.prisma.listing.groupBy({
        by: ['emulatorId'],
        where: reportsWhere,
        _count: { _all: true },
      }),
    ])
    const counts = new Map(reports.map((group) => [group.emulatorId, group._count._all]))
    return idsByReportCount(
      emulators.map(({ id }) => ({ id, count: counts.get(id) ?? 0 })),
      sortDirection ?? this.sortOrder,
    )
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
    const reports = await this.prisma.listing.groupBy({
      by: ['emulatorId'],
      where: publicHandheldReportsWhere(),
      _count: { _all: true },
      orderBy: [{ _count: { emulatorId: Prisma.SortOrder.desc } }, { emulatorId: this.sortOrder }],
      take: limit,
    })
    const ids = reports.map((group) => group.emulatorId)
    const emulators = await this.prisma.emulator.findMany({
      where: { id: { in: ids } },
      select: EmulatorsRepository.selects.trending,
    })
    const counts = new Map(reports.map((group) => [group.emulatorId, group._count._all]))

    return inIdOrder(emulators, ids).map((emulator) => ({
      id: emulator.id,
      name: emulator.name,
      logo: emulator.logo,
      description: emulator.description,
      systems: emulator.systems.map((system) => system.name),
      listingCount: counts.get(emulator.id) ?? 0,
    }))
  }
}
