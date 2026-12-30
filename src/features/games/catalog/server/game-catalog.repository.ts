import { type z } from 'zod'
import { type GetPendingGamesSchema, type UpdateGameSchema } from '@/schemas/game'
import { mobileGameSelect } from '@/server/persistence/mobile-game.prisma'
import {
  PrismaWriteRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { type ResolvedPagination } from '@/server/utils/pagination'
import { normalizeString } from '@/utils/text'
import { ApprovalStatus, Prisma } from '@orm/client'
import { findGamesForIgdb } from '@orm/sql'
import { translateGameWriteError, type GameWriteContext } from './persistence/game-catalog.errors'
import {
  GAME_CONFLICT_SELECT,
  GAME_DELETE_GUARD_SELECT,
  GAME_FOR_UPDATE_SELECT,
  GAME_ID_SELECT,
  GAME_NAME_LOOKUP_SELECT,
  GAME_STATUS_SELECT,
  GAME_TGDB_LOOKUP_SELECT,
  GAME_UPDATE_SELECT,
  gamesByTgdbIdsWhere,
  gamesByTitleAndSystemWhere,
  PENDING_GAME_SELECT,
  pendingGamesOrderBy,
  pendingGamesWhere,
  SYSTEM_KEY_SELECT,
  SYSTEM_NAME_SELECT,
  type GameNameLookupViewer,
  type GameTitleIdentity,
} from './persistence/game-catalog.prisma'

export type GameUpdate = Omit<z.output<typeof UpdateGameSchema>, 'id'>

type PendingGamesInput = z.output<typeof GetPendingGamesSchema>

export type PendingGamesQuery = Pick<
  PendingGamesInput,
  'search' | 'sortField' | 'sortDirection'
> & {
  pagination: ResolvedPagination
}

export interface IgdbGamesQuery {
  systemIds: string[]
  igdbIds: number[]
  titleKeys: string[]
}

export type FoundIgdbGame = Awaited<ReturnType<GameCatalogRepository['findForIgdb']>>[number]

export class GameCatalogRepository extends PrismaWriteRepository<GameWriteContext> {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  protected translateWriteError(error: unknown, context: GameWriteContext): never {
    return translateGameWriteError(error, context)
  }

  findByTgdbIds(tgdbGameIds: number[]) {
    return this.prisma.game.findMany({
      where: gamesByTgdbIdsWhere(tgdbGameIds),
      select: GAME_TGDB_LOOKUP_SELECT,
    })
  }

  findByTitlesAndSystems(games: GameTitleIdentity[], viewer: GameNameLookupViewer) {
    return this.prisma.game.findMany({
      where: gamesByTitleAndSystemWhere(games, viewer),
      select: GAME_NAME_LOOKUP_SELECT,
    })
  }

  listSystems(systemId: string | undefined) {
    return this.prisma.system.findMany({
      where: { id: systemId },
      select: SYSTEM_KEY_SELECT,
      orderBy: { name: Prisma.SortOrder.asc },
    })
  }

  findForIgdb(query: IgdbGamesQuery) {
    return this.prisma.$queryRawTyped(findGamesForIgdb({ ...query }))
  }

  findForMobile(id: string) {
    return this.prisma.game.findUnique({ where: { id }, select: mobileGameSelect() })
  }

  listSubmittedBy(userId: string) {
    return this.prisma.game.findMany({
      where: { submittedBy: userId },
      select: GAME_STATUS_SELECT,
      orderBy: { id: Prisma.SortOrder.asc },
    })
  }

  findSystem(systemId: string) {
    return this.prisma.system.findUnique({ where: { id: systemId }, select: SYSTEM_NAME_SELECT })
  }

  findIdByTitleAndSystem(title: string, systemId: string) {
    return this.prisma.game.findFirst({ where: { title, systemId }, select: GAME_ID_SELECT })
  }

  findConflict(target: GameTitleIdentity & { excludeId: string }) {
    return this.prisma.game.findFirst({
      where: { title: target.title, systemId: target.systemId, NOT: { id: target.excludeId } },
      select: GAME_CONFLICT_SELECT,
    })
  }

  findForUpdate(id: string) {
    return this.prisma.game.findUnique({ where: { id }, select: GAME_FOR_UPDATE_SELECT })
  }

  findForDelete(id: string) {
    return this.prisma.game.findUnique({ where: { id }, select: GAME_DELETE_GUARD_SELECT })
  }

  createSubmitted(
    data: Prisma.GameUncheckedCreateInput,
    context: { title: string; systemName: string },
  ) {
    return this.executeWrite(() => this.prisma.game.create({ data, select: GAME_STATUS_SELECT }), {
      action: 'create',
      ...context,
    })
  }

  update(id: string, data: GameUpdate, context: { title: string; systemName: string }) {
    return this.executeWrite(
      () =>
        this.prisma.game.update({
          where: { id },
          data: { ...data, ...(data.title && { normalizedTitle: normalizeString(data.title) }) },
          select: GAME_UPDATE_SELECT,
        }),
      { action: 'update', ...context },
    )
  }

  async delete(id: string) {
    await this.executeWrite(() => this.prisma.game.delete({ where: { id } }), {
      action: 'delete',
    })
  }

  async submissionCounts(userId: string) {
    const [gamesCount, listingsCount, pcListingsCount] = await Promise.all([
      this.prisma.game.count({
        where: { submittedBy: userId, status: { not: ApprovalStatus.REJECTED } },
      }),
      this.prisma.listing.count({ where: { authorId: userId, ...NOT_DELETED } }),
      this.prisma.pcListing.count({ where: { authorId: userId, ...NOT_DELETED } }),
    ])
    return { gamesCount, listingsCount, pcListingsCount }
  }

  async statusCounts() {
    const [pending, approved, rejected] = await Promise.all([
      this.prisma.game.count({ where: { status: ApprovalStatus.PENDING } }),
      this.prisma.game.count({ where: { status: ApprovalStatus.APPROVED } }),
      this.prisma.game.count({ where: { status: ApprovalStatus.REJECTED } }),
    ])
    return { pending, approved, rejected, total: pending + approved + rejected }
  }

  async listPending(query: PendingGamesQuery) {
    const where = pendingGamesWhere(query.search)
    const [total, games] = await Promise.all([
      this.prisma.game.count({ where }),
      this.prisma.game.findMany({
        where,
        select: PENDING_GAME_SELECT,
        orderBy: pendingGamesOrderBy(query.sortField, query.sortDirection),
        skip: query.pagination.skip,
        take: query.pagination.take,
      }),
    ])
    return { games, total }
  }
}
