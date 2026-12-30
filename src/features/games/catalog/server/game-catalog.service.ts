import { type z } from 'zod'
import { GAME_STATS_CACHE_KEY } from '@/features/games/server/game-stats-cache'
import { ResourceError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { createMutationSuccess } from '@/schemas/common'
import {
  type CheckExistingByNamesAndSystemsSchema,
  type CheckExistingByTgdbIdsSchema,
  type CreateGameSchema,
  type GetPendingGamesSchema,
  type UpdateGameSchema,
} from '@/schemas/game'
import { createGameMetadata, getTgdbGameId } from '@/schemas/gameMetadata'
import { requireUserActor, type Actor, type UserActor } from '@/server/auth/actor'
import {
  invalidateGame,
  invalidateListPages,
  invalidateSitemap,
  revalidateByTag,
  withdrawGameFromPublicCaches,
} from '@/server/cache/invalidation'
import { assertCanEditOwnPendingGame } from '@/server/policies/game-edit.policy'
import { assertGameImageUrlsAllowed } from '@/server/policies/game-image-url.policy'
import { browsedGamesCache, gameStatsCache } from '@/server/utils/cache'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { SpamCheckService } from '@/server/utils/spam-check'
import { submissionBalance } from '@/server/utils/submission-balance'
import { roleIncludesRole } from '@/utils/permission-system'
import { normalizeString } from '@/utils/text'
import { ApprovalStatus, type Prisma, Role, type PrismaClient } from '@orm/client'
import { GameCatalogRepository, type GameUpdate } from './game-catalog.repository'
import { type GameNameLookupViewer } from './persistence/game-catalog.prisma'

type NewGame = Pick<
  Prisma.GameUncheckedCreateInput,
  | 'title'
  | 'systemId'
  | 'imageUrl'
  | 'boxartUrl'
  | 'bannerUrl'
  | 'tgdbGameId'
  | 'isErotic'
  | 'metadata'
>

type ExistingGame = NonNullable<Awaited<ReturnType<GameCatalogRepository['findForUpdate']>>>

function nameLookupViewer(actor: Actor): GameNameLookupViewer {
  if (actor.type === 'anonymous') return { scope: 'approved' }
  if (roleIncludesRole(actor.role, Role.ADMIN)) return { scope: 'all' }
  return { scope: 'approved-or-own-pending', userId: actor.userId }
}

export class GameCatalogService {
  constructor(
    private readonly repository: GameCatalogRepository,
    private readonly spam: SpamCheckService,
  ) {}

  async stats() {
    const cached = gameStatsCache.get(GAME_STATS_CACHE_KEY)
    if (cached) return cached

    const stats = await this.repository.statusCounts()
    gameStatsCache.set(GAME_STATS_CACHE_KEY, stats)
    return stats
  }

  async existingByTgdbIds(input: z.output<typeof CheckExistingByTgdbIdsSchema>) {
    const games = await this.repository.findByTgdbIds(input.tgdbGameIds)

    return Object.fromEntries(
      games.flatMap((game) => {
        const tgdbId = getTgdbGameId(game)
        return tgdbId
          ? [[tgdbId, { id: game.id, title: game.title, systemName: game.system.name }]]
          : []
      }),
    )
  }

  async existingByNamesAndSystems(
    actor: Actor,
    input: z.output<typeof CheckExistingByNamesAndSystemsSchema>,
  ) {
    const games = await this.repository.findByTitlesAndSystems(
      input.games.map((game) => ({ title: game.name, systemId: game.systemId })),
      nameLookupViewer(actor),
    )

    return Object.fromEntries(games.map((game) => [`${game.title}_${game.systemId}`, game.id]))
  }

  async create(actor: Actor, input: z.output<typeof CreateGameSchema>, headers?: Headers) {
    const user = requireUserActor(actor)
    const gameInput = {
      title: input.title,
      systemId: input.systemId,
      imageUrl: input.imageUrl,
      boxartUrl: input.boxartUrl,
      bannerUrl: input.bannerUrl,
      tgdbGameId: input.tgdbGameId,
      isErotic: input.isErotic,
    }

    assertGameImageUrlsAllowed(gameInput, user)

    const system = await this.repository.findSystem(gameInput.systemId)
    if (!system) return ResourceError.system.notFound()

    await this.assertCanSubmit(user)

    const existing = await this.repository.findIdByTitleAndSystem(
      gameInput.title,
      gameInput.systemId,
    )
    if (existing) {
      return ResourceError.game.alreadyExists(gameInput.title, system.name, existing.id)
    }

    await this.spam.check({
      userId: user.userId,
      content: gameInput.title,
      entityType: 'game',
      challengeMode: 'challenge',
      enableRateLimiting: false,
      enableDuplicateDetection: false,
      humanVerificationToken: input.humanVerificationToken,
      headers,
    })

    const metadata = createGameMetadata({
      ...(gameInput.tgdbGameId && { tgdbId: gameInput.tgdbGameId }),
      ...(input.igdbGameId && { igdbId: input.igdbGameId }),
    })

    const created = await this.submit(
      user,
      { ...gameInput, metadata: Object.keys(metadata).length > 0 ? metadata : undefined },
      system.name,
    )

    return { id: created.id }
  }

  async submissionBalance(user: UserActor) {
    const balance = submissionBalance(await this.repository.submissionCounts(user.userId))
    return roleIncludesRole(user.role, Role.AUTHOR)
      ? { ...balance, canSubmitGame: true, reportsNeeded: 0 }
      : balance
  }

  async assertCanSubmit(user: UserActor) {
    const balance = await this.submissionBalance(user)
    if (balance.canSubmitGame) return
    return ResourceError.game.submissionLimitExceeded(
      balance.gamesCount,
      balance.totalListingsCount,
      balance.buffer,
    )
  }

  async submit(user: UserActor, game: NewGame, systemName: string) {
    const isApproved = roleIncludesRole(user.role, Role.AUTHOR)
    const created = await this.repository.createSubmitted(
      {
        ...game,
        normalizedTitle: normalizeString(game.title),
        status: isApproved ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING,
        submittedBy: user.userId,
        submittedAt: new Date(),
        ...(isApproved && { approvedBy: user.userId, approvedAt: new Date() }),
      },
      { title: game.title, systemName },
    )

    gameStatsCache.delete(GAME_STATS_CACHE_KEY)

    if (isApproved) {
      Promise.all([
        invalidateListPages(),
        invalidateSitemap(),
        revalidateByTag('games'),
        revalidateByTag(`system-${game.systemId}`),
      ]).catch((error) => {
        logger.error('[GameCatalog] Cache invalidation failed:', error)
      })
    }

    return created
  }

  async update(actor: Actor, input: z.output<typeof UpdateGameSchema>) {
    const user = requireUserActor(actor)
    const { id, ...data } = input

    const existing = await this.repository.findForUpdate(id)
    if (!existing) return ResourceError.game.notFound()

    assertGameImageUrlsAllowed(data, user)

    const result = await this.applyUpdate(id, data, existing)

    if (result.isErotic !== existing.isErotic) {
      browsedGamesCache.clear()
      await withdrawGameFromPublicCaches(id)
    } else {
      await invalidateGame(id)
    }

    Promise.all([
      invalidateListPages(),
      revalidateByTag('games'),
      revalidateByTag(`system-${result.systemId}`),
    ]).catch((error) => {
      logger.error('[GameCatalog] Cache invalidation failed after update:', error)
    })

    return result
  }

  async updateOwnPending(actor: Actor, input: z.output<typeof UpdateGameSchema>) {
    const user = requireUserActor(actor)
    const { id, ...data } = input

    const existing = await this.repository.findForUpdate(id)
    if (!existing) return ResourceError.game.notFound()

    assertCanEditOwnPendingGame(existing, user.userId)
    assertGameImageUrlsAllowed(data, user)

    const result = await this.applyUpdate(id, data, existing)

    Promise.all([
      invalidateGame(id),
      invalidateListPages(),
      revalidateByTag('games'),
      revalidateByTag(`game-${id}`),
      revalidateByTag(`system-${result.systemId}`),
    ]).catch((error) => {
      logger.error('[GameCatalog] Cache invalidation failed after update:', error)
    })

    return result
  }

  async delete(id: string) {
    const game = await this.repository.findForDelete(id)
    if (!game) return ResourceError.game.notFound()

    const reports = game._count.listings + game._count.pcListings
    if (reports > 0) return ResourceError.game.inUse(reports)

    await this.repository.delete(id)
    gameStatsCache.delete(GAME_STATS_CACHE_KEY)

    return createMutationSuccess()
  }

  async listPending(input: z.output<typeof GetPendingGamesSchema>) {
    const pagination = resolvePagination(input)
    const { games, total } = await this.repository.listPending({
      search: input.search,
      sortField: input.sortField,
      sortDirection: input.sortDirection,
      pagination,
    })

    return { games, pagination: paginationResult(total, pagination) }
  }

  private async applyUpdate(id: string, data: GameUpdate, existing: ExistingGame) {
    await this.assertNoConflicts(id, data, existing)

    return this.repository.update(id, data, {
      title: data.title ?? existing.title,
      systemName: existing.system.name,
    })
  }

  private async assertNoConflicts(id: string, data: GameUpdate, existing: ExistingGame) {
    const title = data.title ?? existing.title

    if (data.systemId && data.systemId !== existing.systemId) {
      const conflict = await this.repository.findConflict({
        title,
        systemId: data.systemId,
        excludeId: id,
      })
      if (conflict) return ResourceError.game.alreadyExists(title, conflict.system.name)
    }

    if (data.title && data.title !== existing.title) {
      const conflict = await this.repository.findConflict({
        title: data.title,
        systemId: data.systemId ?? existing.systemId,
        excludeId: id,
      })
      if (conflict) return ResourceError.game.alreadyExists(data.title, existing.system.name)
    }
  }
}

export function createGameCatalogService(prisma: PrismaClient): GameCatalogService {
  return new GameCatalogService(new GameCatalogRepository(prisma), new SpamCheckService(prisma))
}
