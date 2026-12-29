import { publicReportsWhere } from '@/features/reports/server/report-visibility.policy'
import { type MobileGame, mobileGameSelect } from '@/server/persistence/mobile-game.prisma'
import { ADMIN_REPORT_COUNTS, reportCounts } from '@/server/persistence/report-counts.prisma'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { adultGamesWhere } from '@/server/policies/game-visibility.policy'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { pageByReports } from '@/server/utils/report-ranking'
import { normalizeGameTitle } from '@/server/utils/steamGameBatcher'
import { andWhere, hiddenAuthorsWhere } from '@/server/utils/user-block-filters'
import { roleIncludesRole } from '@/utils/permission-system'
import { normalizeString } from '@/utils/text'
import { Prisma, ApprovalStatus, Role } from '@orm/client'
import { findGameIdsBySteamLookup } from '@orm/sql'
import { BaseRepository } from './base.repository'
import type { PaginationResult } from '@/schemas/pagination'

function hasSteamAppId(metadata: unknown): metadata is { steamAppId: string } {
  return (
    typeof metadata === 'object' &&
    metadata !== null &&
    'steamAppId' in metadata &&
    typeof metadata.steamAppId === 'string'
  )
}

export interface GameFilters {
  systemId?: string | null
  search?: string | null
  status?: ApprovalStatus | null
  submittedBy?: string | null
  listingFilter?: 'all' | 'withListings' | 'noListings' | null
  limit: number
  offset?: number | null
  page?: number | null
  sortField?: string | null
  sortDirection?: Prisma.SortOrder | null
  userRole?: Role | null
  userId?: string | null
  showNsfw?: boolean | null
}

const GAME_FIELDS = {
  id: true,
  title: true,
  normalizedTitle: true,
  systemId: true,
  imageUrl: true,
  boxartUrl: true,
  bannerUrl: true,
  tgdbGameId: true,
  metadata: true,
  isErotic: true,
  ageRating: true,
  status: true,
  submittedBy: true,
  submittedAt: true,
  approvedBy: true,
  approvedAt: true,
  createdAt: true,
} satisfies Prisma.GameSelect

export class GamesRepository extends BaseRepository {
  static readonly includes = {
    minimal: {
      system: { select: { id: true, name: true } },
    } satisfies Prisma.GameInclude,
  } as const

  static readonly selects = {
    withCounts: {
      ...GAME_FIELDS,
      system: { select: { id: true, name: true } },
      _count: { select: ADMIN_REPORT_COUNTS },
    } satisfies Prisma.GameSelect,

    withSubmitter: {
      ...GAME_FIELDS,
      system: { select: { id: true, name: true } },
      submitter: { select: { id: true, name: true } },
      _count: { select: ADMIN_REPORT_COUNTS },
    } satisfies Prisma.GameSelect,

    details: {
      ...GAME_FIELDS,
      system: {
        select: {
          id: true,
          name: true,
          key: true,
          tgdbPlatformId: true,
          emulators: { select: { id: true, name: true } },
        },
      },
      submitter: { select: { id: true, name: true } },
    } satisfies Prisma.GameSelect,
  } as const

  async list(filters: GameFilters): Promise<{
    games: (
      | Prisma.GameGetPayload<{ select: typeof GamesRepository.selects.withSubmitter }>
      | Prisma.GameGetPayload<{ select: typeof GamesRepository.selects.withCounts }>
    )[]
    pagination: PaginationResult
  }> {
    const { sortField, sortDirection, userRole } = filters

    const reports = roleIncludesRole(userRole, Role.ADMIN) ? NOT_DELETED : publicReportsWhere()
    const counts = reportCounts(reports)
    const where = this.buildWhereClause(filters, reports)
    const orderBy = this.buildOrderBy(sortField, sortDirection)
    const pagination = resolvePagination(filters)
    const includeSubmitter = roleIncludesRole(userRole, Role.ADMIN)

    const select = includeSubmitter
      ? GamesRepository.selects.withSubmitter
      : { ...GamesRepository.selects.withCounts, _count: { select: counts } }
    if (sortField === 'listingsCount') {
      const rows = await this.prisma.game.findMany({
        where,
        select: { id: true, _count: { select: counts } },
      })
      const page = await pageByReports(rows, sortDirection ?? this.sortOrder, pagination, (ids) =>
        this.prisma.game.findMany({ where: { AND: [where, { id: { in: ids } }] }, select }),
      )
      return { games: page.items, pagination: page.pagination }
    }
    const [total, games] = await Promise.all([
      this.prisma.game.count({ where }),
      this.prisma.game.findMany({
        where,
        select,
        // The same title exists on several systems, so pages need a fixed order.
        orderBy: [orderBy, { id: Prisma.SortOrder.asc }],
        skip: pagination.skip,
        take: pagination.take,
      }),
    ])

    return { games, pagination: paginationResult(total, pagination) }
  }

  async byIdMobile(id: string, showAdultGames: boolean): Promise<MobileGame | null> {
    return this.prisma.game.findFirst({
      where: { id, ...adultGamesWhere(showAdultGames) },
      select: mobileGameSelect(),
    })
  }

  async byId(
    id: string,
  ): Promise<Prisma.GameGetPayload<{ select: typeof GamesRepository.selects.details }> | null> {
    return this.prisma.game.findUnique({ where: { id }, select: GamesRepository.selects.details })
  }

  async exists(title: string, systemId: string): Promise<boolean> {
    const game = await this.prisma.game.findFirst({ where: { title, systemId } })
    return !!game
  }

  async create(
    data: Prisma.GameCreateInput,
  ): Promise<Prisma.GameGetPayload<{ include: typeof GamesRepository.includes.minimal }>> {
    return this.handleDatabaseOperation(
      () =>
        this.prisma.game.create({
          data: { ...data, normalizedTitle: normalizeString(data.title) },
          include: GamesRepository.includes.minimal,
        }),
      'Game',
    )
  }

  async update(
    id: string,
    data: Prisma.GameUpdateInput,
  ): Promise<Prisma.GameGetPayload<{ include: typeof GamesRepository.includes.minimal }>> {
    return this.handleDatabaseOperation(
      () =>
        this.prisma.game.update({
          where: { id },
          data: {
            ...data,
            ...(typeof data.title === 'string' && { normalizedTitle: normalizeString(data.title) }),
          },
          include: GamesRepository.includes.minimal,
        }),
      'Game',
    )
  }

  async delete(id: string): Promise<void> {
    await this.handleDatabaseOperation(() => this.prisma.game.delete({ where: { id } }), 'Game')
  }

  private buildWhereClause(
    filters: GameFilters,
    reports: ReturnType<typeof publicReportsWhere>,
  ): Prisma.GameWhereInput {
    const { systemId, search, status, submittedBy, listingFilter, userRole, userId, showNsfw } =
      filters
    const conditions: Prisma.GameWhereInput[] = [adultGamesWhere(showNsfw)]

    if (systemId) conditions.push({ systemId })

    if (listingFilter === 'withListings') {
      conditions.push({
        OR: [{ listings: { some: reports } }, { pcListings: { some: reports } }],
      })
    } else if (listingFilter === 'noListings') {
      conditions.push({ listings: { none: reports } }, { pcListings: { none: reports } })
    }

    if (roleIncludesRole(userRole, Role.ADMIN)) {
      if (status) conditions.push({ status })
      if (submittedBy) conditions.push({ submittedBy })
    } else if (userId) {
      if (status === ApprovalStatus.PENDING) {
        conditions.push({ status: ApprovalStatus.PENDING, submittedBy: userId })
      } else {
        conditions.push({
          OR: [
            { status: ApprovalStatus.APPROVED },
            { status: ApprovalStatus.PENDING, submittedBy: userId },
          ],
        })
      }
    } else {
      conditions.push({ status: ApprovalStatus.APPROVED })
    }

    if (search?.trim()) {
      for (const word of normalizeString(search).split(/\s+/)) {
        conditions.push({ normalizedTitle: { contains: word, mode: this.mode } })
      }
    }

    return conditions.length > 0 ? { AND: conditions } : {}
  }

  private buildOrderBy(
    sortField?: string | null,
    sortDirection?: Prisma.SortOrder | null,
  ): Prisma.GameOrderByWithRelationInput {
    const direction = sortDirection || this.sortOrder

    switch (sortField) {
      case 'title':
        return { title: direction }
      case 'system.name':
        return { system: { name: direction } }
      case 'submittedAt':
        return { submittedAt: direction }
      case 'status':
        return { status: direction }
      default:
        return { title: this.sortOrder }
    }
  }

  /** Matches by Steam app id in metadata first, then exact title, then punctuation-insensitive title. */
  async batchBySteamAppIds(
    steamAppIdToName: Map<string, string>,
    options: {
      emulatorName?: string
      maxListingsPerGame?: number
      showNsfw?: boolean
      hiddenUserIds?: readonly string[]
    } = {},
  ) {
    const { emulatorName, maxListingsPerGame = 1, showNsfw = false } = options

    const candidates = await this.prisma.$queryRawTyped(
      findGameIdsBySteamLookup({
        steamAppIds: Array.from(steamAppIdToName.keys()),
        normalizedTitles: Array.from(steamAppIdToName.values(), normalizeGameTitle),
      }),
    )

    const where: Prisma.GameWhereInput = {
      id: { in: candidates.map((candidate) => candidate.id) },
      status: ApprovalStatus.APPROVED,
      ...adultGamesWhere(showNsfw),
    }

    const listingsWhere = andWhere<Prisma.ListingWhereInput>(
      {
        ...NOT_DELETED,
        status: ApprovalStatus.APPROVED,
        ...(emulatorName && {
          emulator: {
            name: {
              equals: emulatorName,
              mode: Prisma.QueryMode.insensitive,
            },
          },
        }),
      },
      hiddenAuthorsWhere(options.hiddenUserIds ?? []),
    )

    const games = await this.prisma.game.findMany({
      where,
      select: {
        ...mobileGameSelect(),
        listings: {
          where: listingsWhere,
          select: {
            id: true,
            deviceId: true,
            gameId: true,
            emulatorId: true,
            performanceId: true,
            notes: true,
            upvoteCount: true,
            downvoteCount: true,
            voteCount: true,
            successRate: true,
            device: {
              select: {
                id: true,
                modelName: true,
                soc: {
                  select: {
                    id: true,
                    name: true,
                    manufacturer: true,
                    architecture: true,
                    processNode: true,
                    cpuCores: true,
                    gpuModel: true,
                  },
                },
              },
            },
            emulator: {
              select: {
                id: true,
                name: true,
                logo: true,
              },
            },
            performance: {
              select: {
                id: true,
                label: true,
                rank: true,
                description: true,
              },
            },
            customFieldValues: {
              select: {
                id: true,
                listingId: true,
                customFieldDefinitionId: true,
                value: true,
                customFieldDefinition: {
                  select: {
                    id: true,
                    type: true,
                    label: true,
                    name: true,
                  },
                },
              },
            },
          },
          orderBy: [{ successRate: Prisma.SortOrder.desc }, { voteCount: Prisma.SortOrder.desc }],
          take: maxListingsPerGame,
        },
      },
    })

    const gamesBySteamAppId = new Map<string, (typeof games)[0]>()
    const gamesByTitle = new Map<string, (typeof games)[0]>()
    const gamesByNormalizedTitle = new Map<string, (typeof games)[0]>()

    for (const game of games) {
      if (hasSteamAppId(game.metadata)) {
        gamesBySteamAppId.set(game.metadata.steamAppId, game)
      }

      gamesByTitle.set(game.title, game)

      const normalizedTitle = normalizeGameTitle(game.title)
      gamesByNormalizedTitle.set(normalizedTitle, game)
    }

    const results: {
      steamAppId: string
      game: (typeof games)[0] | null
      matchStrategy: 'metadata' | 'exact' | 'normalized' | 'not_found'
    }[] = []

    for (const [steamAppId, steamAppName] of steamAppIdToName.entries()) {
      const gameWithAppId = gamesBySteamAppId.get(steamAppId)
      if (gameWithAppId) {
        results.push({ steamAppId, game: gameWithAppId, matchStrategy: 'metadata' })
        continue
      }

      const gameWithTitle = gamesByTitle.get(steamAppName)
      if (gameWithTitle) {
        results.push({ steamAppId, game: gameWithTitle, matchStrategy: 'exact' })
        continue
      }

      const normalizedName = normalizeGameTitle(steamAppName)
      const gameWithNormalizedTitle = gamesByNormalizedTitle.get(normalizedName)
      if (gameWithNormalizedTitle) {
        results.push({ steamAppId, game: gameWithNormalizedTitle, matchStrategy: 'normalized' })
        continue
      }

      results.push({
        steamAppId,
        game: null,
        matchStrategy: 'not_found',
      })
    }

    return results
  }
}
