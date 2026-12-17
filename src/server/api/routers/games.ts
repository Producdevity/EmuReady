import { PAGINATION } from '@/data/constants'
import { GameModerationRepository } from '@/features/games/moderation/server/game-moderation.repository'
import {
  GameModerationService,
  GAME_STATS_CACHE_KEY,
} from '@/features/games/moderation/server/game-moderation.service'
import {
  GameModerationResultSchema,
  BulkGameApprovalResultSchema,
  BulkGameRejectionResultSchema,
} from '@/features/games/moderation/shared/game-moderation.schemas'
import { AppError, ResourceError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import {
  createMutationSuccess,
  EntityIdOutputSchema,
  MutationSuccessSchema,
} from '@/schemas/common'
import {
  ApproveGameSchema,
  ExistingGamesByNameAndSystemOutputSchema,
  ExistingGamesByTgdbIdOutputSchema,
  GameDetailsOutputSchema,
  GameStatsOutputSchema,
  GameUpdateOutputSchema,
  GamesListOutputSchema,
  PendingGamesOutputSchema,
  CheckExistingByTgdbIdsSchema,
  CheckExistingByNamesAndSystemsSchema,
  CreateGameSchema,
  DeleteGameSchema,
  GetGameByIdSchema,
  GetGamesSchema,
  GetPendingGamesSchema,
  UpdateGameSchema,
  BulkApproveGamesSchema,
  BulkRejectGamesSchema,
  FindSwitchTitleIdSchema,
  GetBestSwitchTitleIdSchema,
  GetSwitchGamesStatsSchema,
  FindThreeDsTitleIdSchema,
  GetBestThreeDsTitleIdSchema,
  GetThreeDsGamesStatsSchema,
  OverrideGameStatusSchema,
} from '@/schemas/game'
import {
  BestTitleIdOutputSchema,
  FindSwitchTitleIdOutputSchema,
  FindThreeDsTitleIdOutputSchema,
  GamesCacheStatsOutputSchema,
} from '@/schemas/gameLookup'
import { createGameMetadata, getTgdbGameId } from '@/schemas/gameMetadata'
import {
  approveGamesProcedure,
  createTRPCRouter,
  editGamesProcedure,
  deleteGamesProcedure,
  protectedProcedure,
  publicProcedure,
  superAdminProcedure,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { createActorFromSession } from '@/server/auth/actor'
import {
  invalidateGame,
  invalidateListPages,
  invalidateSitemap,
  revalidateByTag,
} from '@/server/cache/invalidation'
import { assertCanEditOwnPendingGame } from '@/server/policies/game-edit.policy'
import { assertGameImageUrlsAllowed } from '@/server/policies/game-image-url.policy'
import { GamesRepository } from '@/server/repositories/games.repository'
import { gameStatsCache } from '@/server/utils/cache'
import { buildOrderBy, paginate } from '@/server/utils/pagination'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { buildSearchFilter } from '@/server/utils/query-builders'
import { checkSpamContent } from '@/server/utils/spam-check'
import { getSubmissionBalance } from '@/server/utils/submission-balance'
import {
  findTitleIdForGameName,
  getBestTitleIdMatch,
  getSwitchGamesStats,
} from '@/server/utils/switchGameSearch'
import {
  findThreeDsTitleIdForGameName,
  getBestThreeDsTitleIdMatch,
  getThreeDsGamesStats,
} from '@/server/utils/threeDsGameSearch'
import { roleIncludesRole } from '@/utils/permission-system'
import { normalizeString } from '@/utils/text'
import { ApprovalStatus, Role, type Prisma } from '@orm/client'
import type { z } from 'zod'

async function validateGameConflicts(
  prisma: Prisma.TransactionClient,
  id: string,
  data: { title?: string; systemId?: string },
  existingGame: { title: string; systemId: string; system: { name: string } },
) {
  // If changing system, check for title conflicts
  if (data.systemId && data.systemId !== existingGame.systemId) {
    const systemConflict = await prisma.game.findFirst({
      where: {
        title: data.title ?? existingGame.title,
        systemId: data.systemId,
        NOT: { id },
      },
      include: { system: true },
    })

    if (systemConflict) {
      return ResourceError.game.alreadyExists(
        data.title ?? existingGame.title,
        systemConflict.system.name,
      )
    }
  }

  // If changing title, check for conflicts within the same system
  if (data.title && data.title !== existingGame.title) {
    const titleConflict = await prisma.game.findFirst({
      where: {
        title: data.title,
        systemId: data.systemId ?? existingGame.systemId,
        NOT: { id },
      },
    })

    if (titleConflict) {
      return ResourceError.game.alreadyExists(data.title, existingGame.system.name)
    }
  }
}

const GAME_UPDATE_SELECT = {
  id: true,
  title: true,
  systemId: true,
  imageUrl: true,
  boxartUrl: true,
  bannerUrl: true,
  isErotic: true,
} satisfies Prisma.GameSelect

async function performGameUpdate(
  prisma: Prisma.TransactionClient,
  id: string,
  data: Omit<z.output<typeof UpdateGameSchema>, 'id'>,
  existingGame: { title: string; system: { name: string } },
) {
  try {
    return await prisma.game.update({
      where: { id },
      data: { ...data, ...(data.title && { normalizedTitle: normalizeString(data.title) }) },
      select: GAME_UPDATE_SELECT,
    })
  } catch (error) {
    if (isPrismaError(error, PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION)) {
      return ResourceError.game.alreadyExists(
        data.title ?? existingGame.title,
        existingGame.system.name,
      )
    }
    throw error
  }
}

export const gamesRouter = createTRPCRouter({
  get: publicProcedure
    .input(GetGamesSchema)
    .output(GamesListOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new GamesRepository(ctx.prisma)

      // Handle backward compatibility for hideGamesWithNoListings
      const effectiveListingFilter =
        input?.listingFilter ?? (input?.hideGamesWithNoListings ? 'withListings' : 'all')

      const limit = input?.limit ?? PAGINATION.DEFAULT_LIMIT

      // For empty search with offset 0, we can optimize by returning fewer results initially
      const effectiveLimit =
        !input?.search && input?.offset === 0 && !input?.page ? Math.min(limit, 50) : limit

      const filters = {
        ...input,
        search: input?.search?.trim() || undefined,
        listingFilter: effectiveListingFilter,
        limit: effectiveLimit,
        userRole: ctx.session?.user?.role,
        userId: ctx.session?.user?.id,
      }

      return repository.list(filters)
    }),

  stats: viewStatisticsProcedure.output(GameStatsOutputSchema).query(async ({ ctx }) => {
    const cached = gameStatsCache.get(GAME_STATS_CACHE_KEY)
    if (cached) return cached

    const repository = new GamesRepository(ctx.prisma)
    const stats = await repository.stats()

    gameStatsCache.set(GAME_STATS_CACHE_KEY, stats)

    return stats
  }),

  byId: publicProcedure
    .input(GetGameByIdSchema)
    .output(GameDetailsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new GamesRepository(ctx.prisma)
      const game = await repository.byId(input.id)

      if (!game) return ResourceError.game.notFound()

      // Admins and moderators can always see all games
      const isAdmin = roleIncludesRole(ctx.session?.user?.role, Role.ADMIN)

      // For regular users, check NSFW preference
      if (!isAdmin && !ctx.session?.user?.showNsfw && game.isErotic) {
        return ResourceError.game.notFound()
      }

      return game
    }),

  checkExistingByTgdbIds: publicProcedure
    .input(CheckExistingByTgdbIdsSchema)
    .output(ExistingGamesByTgdbIdOutputSchema)
    .query(async ({ ctx, input }) => {
      // Check both tgdbGameId field and metadata.tgdbId for backward compatibility
      const existingGames = await ctx.prisma.game.findMany({
        where: {
          OR: [
            { tgdbGameId: { in: input.tgdbGameIds } },
            // Check games where metadata contains tgdbId (backward compatibility)
            ...input.tgdbGameIds.map((id) => ({
              metadata: {
                path: ['tgdbId'],
                equals: id,
              },
            })),
          ],
        },
        select: {
          id: true,
          tgdbGameId: true,
          metadata: true,
          title: true,
          system: { select: { name: true } },
        },
      })

      return Object.fromEntries(
        existingGames.flatMap((game) => {
          const tgdbId = getTgdbGameId(game)
          return tgdbId
            ? [[tgdbId, { id: game.id, title: game.title, systemName: game.system.name }]]
            : []
        }),
      )
    }),

  checkExistingByNamesAndSystems: publicProcedure
    .input(CheckExistingByNamesAndSystemsSchema)
    .output(ExistingGamesByNameAndSystemOutputSchema)
    .query(async ({ ctx, input }) => {
      // Build where clause that includes approval status filtering
      const where: Prisma.GameWhereInput = {
        OR: input.games.map((game) => ({
          title: game.name,
          systemId: game.systemId,
        })),
      }

      // Apply same approval logic as the get query
      if (roleIncludesRole(ctx.session?.user?.role, Role.ADMIN)) {
        // Admins can see all games including pending/rejected
      } else if (ctx.session?.user) {
        // Authenticated users see approved games + their own pending games
        where.AND = {
          OR: [
            { status: ApprovalStatus.APPROVED },
            {
              status: ApprovalStatus.PENDING,
              submittedBy: ctx.session.user.id,
            },
          ],
        }
      } else {
        // Public users only see approved games
        where.status = ApprovalStatus.APPROVED
      }

      const existingGames = await ctx.prisma.game.findMany({
        where,
        select: { id: true, title: true, systemId: true },
      })

      return Object.fromEntries(
        existingGames.map((game) => [`${game.title}_${game.systemId}`, game.id]),
      )
    }),

  create: protectedProcedure
    .input(CreateGameSchema)
    .output(EntityIdOutputSchema)
    .mutation(async ({ ctx, input }) => {
      const gameInput = {
        title: input.title,
        systemId: input.systemId,
        imageUrl: input.imageUrl,
        boxartUrl: input.boxartUrl,
        bannerUrl: input.bannerUrl,
        tgdbGameId: input.tgdbGameId,
        igdbGameId: input.igdbGameId,
        isErotic: input.isErotic,
      }

      assertGameImageUrlsAllowed(gameInput, ctx.session.user)

      const system = await ctx.prisma.system.findUnique({
        where: { id: gameInput.systemId },
      })

      if (!system) return ResourceError.system.notFound()

      // Check submission balance for non-AUTHOR users
      // Users can only submit games up to a buffer limit compared to their listings count
      const isAuthorOrHigher = roleIncludesRole(ctx.session.user.role, Role.AUTHOR)
      if (!isAuthorOrHigher) {
        const balance = await getSubmissionBalance(ctx.prisma, ctx.session.user.id)
        if (!balance.canSubmitGame) {
          return ResourceError.game.submissionLimitExceeded(
            balance.gamesCount,
            balance.totalListingsCount,
            balance.buffer,
          )
        }
      }

      // Check if game with same title already exists for this system
      const existingGame = await ctx.prisma.game.findFirst({
        where: { title: gameInput.title, systemId: gameInput.systemId },
      })

      if (existingGame) {
        return ResourceError.game.alreadyExists(gameInput.title, system.name, existingGame.id)
      }

      await checkSpamContent({
        prisma: ctx.prisma,
        userId: ctx.session.user.id,
        content: gameInput.title,
        entityType: 'game',
        challengeMode: 'challenge',
        enableRateLimiting: false,
        enableDuplicateDetection: false,
        humanVerificationToken: input.humanVerificationToken,
        headers: ctx.headers,
      })

      try {
        const { igdbGameId, ...gameData } = gameInput

        // Build metadata object for external provider IDs
        const metadata = createGameMetadata({
          ...(gameData.tgdbGameId && { tgdbId: gameData.tgdbGameId }),
          ...(igdbGameId && { igdbId: igdbGameId }),
        })

        const result = await ctx.prisma.game.create({
          data: {
            ...gameData,
            normalizedTitle: normalizeString(gameData.title),
            metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
            status: isAuthorOrHigher ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING,
            submittedBy: ctx.session.user.id,
            submittedAt: new Date(),
            ...(isAuthorOrHigher && {
              approvedBy: ctx.session.user.id,
              approvedAt: new Date(),
            }),
          },
          select: { id: true, status: true },
        })

        gameStatsCache.delete(GAME_STATS_CACHE_KEY)

        // Queue SEO cache invalidation (non-blocking)
        if (result.status === ApprovalStatus.APPROVED) {
          Promise.all([
            invalidateListPages(),
            invalidateSitemap(),
            revalidateByTag('games'),
            revalidateByTag(`system-${gameInput.systemId}`),
          ]).catch((error) => {
            logger.error('[Games Router] Cache invalidation failed:', error)
          })
        }

        return { id: result.id }
      } catch (error) {
        if (isPrismaError(error, PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION)) {
          return ResourceError.game.alreadyExists(gameInput.title, system.name)
        }
        throw error
      }
    }),

  update: editGamesProcedure
    .input(UpdateGameSchema)
    .output(GameUpdateOutputSchema)
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input

      // Check if game exists
      const existingGame = await ctx.prisma.game.findUnique({
        where: { id },
        include: { system: true },
      })

      if (!existingGame) return ResourceError.game.notFound()

      assertGameImageUrlsAllowed(data, ctx.session.user)

      await validateGameConflicts(ctx.prisma, id, data, existingGame!)

      const result = await performGameUpdate(ctx.prisma, id, data, existingGame!)

      // Queue SEO cache invalidation (non-blocking)
      Promise.all([
        invalidateGame(id),
        invalidateListPages(),
        revalidateByTag('games'),
        revalidateByTag(`game-${id}`),
        revalidateByTag(`system-${result.systemId}`),
      ]).catch((error) => {
        console.error('[Games Router] Cache invalidation failed after update:', error)
      })

      return result
    }),

  updateOwnPendingGame: protectedProcedure
    .input(UpdateGameSchema)
    .output(GameUpdateOutputSchema)
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input

      // Check if game exists and user owns it
      const existingGame = await ctx.prisma.game.findUnique({
        where: { id },
        include: { system: true },
      })

      if (!existingGame) return ResourceError.game.notFound()

      assertCanEditOwnPendingGame(existingGame, ctx.session.user.id)

      assertGameImageUrlsAllowed(data, ctx.session.user)

      await validateGameConflicts(ctx.prisma, id, data, existingGame)

      const result = await performGameUpdate(ctx.prisma, id, data, existingGame)

      // Queue SEO cache invalidation (non-blocking)
      Promise.all([
        invalidateGame(id),
        invalidateListPages(),
        revalidateByTag('games'),
        revalidateByTag(`game-${id}`),
        revalidateByTag(`system-${result.systemId}`),
      ]).catch((error) => {
        logger.error('[Games Router] Cache invalidation failed after update:', error)
      })

      return result
    }),

  delete: deleteGamesProcedure
    .input(DeleteGameSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const game = await ctx.prisma.game.findUnique({
        where: { id: input.id },
        include: { listings: true },
      })

      if (!game) return ResourceError.game.notFound()

      if (game.listings.length > 0) return ResourceError.game.inUse(game.listings.length)

      try {
        await ctx.prisma.game.delete({
          where: { id: input.id },
        })

        gameStatsCache.delete(GAME_STATS_CACHE_KEY)

        return createMutationSuccess()
      } catch (error) {
        if (isPrismaError(error, PRISMA_ERROR_CODES.FOREIGN_KEY_CONSTRAINT_VIOLATION)) {
          return ResourceError.game.inUse(0)
        }
        throw error
      }
    }),

  // endpoints for an approval system
  getPendingGames: approveGamesProcedure
    .input(GetPendingGamesSchema)
    .output(PendingGamesOutputSchema)
    .query(async ({ ctx, input }) => {
      const {
        search,
        limit = 20,
        offset = 0,
        page,
        sortField = 'submittedAt',
        sortDirection = 'desc',
      } = input ?? {}

      const where: Prisma.GameWhereInput = { status: ApprovalStatus.PENDING }

      const searchConditions = buildSearchFilter(search, ['title', 'system.name', 'submitter.name'])
      if (searchConditions) where.OR = searchConditions

      const sortConfig = {
        title: (dir: 'asc' | 'desc') => ({ title: dir }),
        submittedAt: (dir: 'asc' | 'desc') => ({ submittedAt: dir }),
        'system.name': (dir: 'asc' | 'desc') => ({ system: { name: dir } }),
      }

      const orderBy = buildOrderBy<Prisma.GameOrderByWithRelationInput>(
        sortConfig,
        sortField,
        sortDirection,
        { submittedAt: 'desc' },
      )

      const actualOffset = page ? (page - 1) * limit : (offset ?? 0)

      const [total, games] = await Promise.all([
        ctx.prisma.game.count({ where }),
        ctx.prisma.game.findMany({
          where,
          select: {
            id: true,
            title: true,
            imageUrl: true,
            boxartUrl: true,
            bannerUrl: true,
            tgdbGameId: true,
            metadata: true,
            isErotic: true,
            status: true,
            submittedAt: true,
            system: { select: { id: true, name: true, key: true, tgdbPlatformId: true } },
            submitter: { select: { id: true, name: true, email: true, profileImage: true } },
          },
          orderBy: orderBy as Prisma.GameOrderByWithRelationInput,
          skip: actualOffset,
          take: limit,
        }),
      ])

      const pagination = paginate({
        total: total,
        page: page ?? Math.floor(actualOffset / limit) + 1,
        limit: limit,
      })

      return { games, pagination }
    }),

  approveGame: approveGamesProcedure
    .input(ApproveGameSchema)
    .output(GameModerationResultSchema)
    .mutation(async ({ ctx, input }) => {
      const game = await new GameModerationService(new GameModerationRepository(ctx.prisma)).review(
        createActorFromSession(ctx.session),
        input,
      )
      return { status: game.status }
    }),

  bulkApproveGames: approveGamesProcedure
    .input(BulkApproveGamesSchema)
    .output(BulkGameApprovalResultSchema)
    .mutation(async ({ ctx, input }) => {
      const approvedCount = await new GameModerationService(
        new GameModerationRepository(ctx.prisma),
      ).approveMany(createActorFromSession(ctx.session), input.gameIds)
      return {
        success: true,
        approvedCount,
        message: `Successfully approved ${approvedCount} game(s)`,
      }
    }),

  bulkRejectGames: approveGamesProcedure
    .input(BulkRejectGamesSchema)
    .output(BulkGameRejectionResultSchema)
    .mutation(async ({ ctx, input }) => {
      const rejectedCount = await new GameModerationService(
        new GameModerationRepository(ctx.prisma),
      ).rejectMany(createActorFromSession(ctx.session), input.gameIds)
      return {
        success: true,
        rejectedCount,
        message: `Successfully rejected ${rejectedCount} game(s)`,
      }
    }),

  // Nintendo Switch Title ID lookup endpoints
  findSwitchTitleId: publicProcedure
    .input(FindSwitchTitleIdSchema)
    .output(FindSwitchTitleIdOutputSchema)
    .query(async ({ input }) => {
      const { gameName, maxResults } = input

      try {
        const results = await findTitleIdForGameName(gameName, maxResults)
        return {
          success: true,
          results,
          query: gameName,
          totalResults: results.length,
        }
      } catch (error) {
        console.error('Error finding Switch title ID:', error)
        return AppError.internalError('Failed to search for Switch title ID')
      }
    }),

  getBestSwitchTitleId: publicProcedure
    .input(GetBestSwitchTitleIdSchema)
    .output(BestTitleIdOutputSchema)
    .query(async ({ input }) => {
      const { gameName } = input

      try {
        const titleId = await getBestTitleIdMatch(gameName)
        return {
          success: true,
          titleId,
          query: gameName,
          found: titleId !== null,
        }
      } catch (error) {
        console.error('Error getting Switch title ID match:', error)
        return AppError.internalError('Failed to find Switch title ID match')
      }
    }),

  getSwitchGamesStats: publicProcedure
    .input(GetSwitchGamesStatsSchema)
    .output(GamesCacheStatsOutputSchema)
    .query(async () => {
      try {
        const stats = await getSwitchGamesStats()
        return {
          success: true,
          ...stats,
        }
      } catch (error) {
        console.error('Error getting Switch games stats:', error)
        return AppError.internalError('Failed to get Switch games statistics')
      }
    }),

  // Nintendo 3DS Title ID lookup endpoints
  findThreeDsTitleId: publicProcedure
    .input(FindThreeDsTitleIdSchema)
    .output(FindThreeDsTitleIdOutputSchema)
    .query(async ({ input }) => {
      const { gameName, maxResults } = input

      try {
        const results = await findThreeDsTitleIdForGameName(gameName, maxResults)
        return {
          success: true,
          results,
          query: gameName,
          totalResults: results.length,
        }
      } catch (error) {
        console.error('Error finding 3DS title ID:', error)
        return AppError.internalError('Failed to search for 3DS title ID')
      }
    }),

  getBestThreeDsTitleId: publicProcedure
    .input(GetBestThreeDsTitleIdSchema)
    .output(BestTitleIdOutputSchema)
    .query(async ({ input }) => {
      const { gameName } = input

      try {
        const titleId = await getBestThreeDsTitleIdMatch(gameName)
        return {
          success: true,
          titleId,
          query: gameName,
          found: titleId !== null,
        }
      } catch (error) {
        console.error('Error getting 3DS title ID match:', error)
        return AppError.internalError('Failed to find 3DS title ID match')
      }
    }),

  getThreeDsGamesStats: publicProcedure
    .input(GetThreeDsGamesStatsSchema)
    .output(GamesCacheStatsOutputSchema)
    .query(async () => {
      try {
        const stats = await getThreeDsGamesStats()
        return {
          success: true,
          ...stats,
        }
      } catch (error) {
        console.error('Error getting 3DS games stats:', error)
        return AppError.internalError('Failed to get 3DS games statistics')
      }
    }),

  // SUPER_ADMIN only: Override game status regardless of current state
  overrideStatus: superAdminProcedure
    .input(OverrideGameStatusSchema)
    .output(GameModerationResultSchema)
    .mutation(async ({ ctx, input }) => {
      const game = await new GameModerationService(
        new GameModerationRepository(ctx.prisma),
      ).overrideStatus(createActorFromSession(ctx.session), input)
      return { status: game.status }
    }),

  // ADMIN and SUPER_ADMIN: Update game status (same as override but with role check)
  updateStatus: approveGamesProcedure
    .input(OverrideGameStatusSchema)
    .output(GameModerationResultSchema)
    .mutation(async ({ ctx, input }) => {
      const game = await new GameModerationService(
        new GameModerationRepository(ctx.prisma),
      ).overrideStatus(createActorFromSession(ctx.session), input)
      return { status: game.status }
    }),
})
