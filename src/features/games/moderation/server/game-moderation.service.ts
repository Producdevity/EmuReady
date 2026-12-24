import { type z } from 'zod'
import { type GameModerationStatus } from '@/features/games/moderation/shared/game-moderation.schemas'
import { GAME_STATS_CACHE_KEY } from '@/features/games/server/game-stats-cache'
import { AppError, ResourceError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { TrustService } from '@/lib/trust/service'
import { type ApproveGameInput, type OverrideGameStatusSchema } from '@/schemas/game'
import { type MobileAdminGetPendingGamesSchema } from '@/schemas/mobile'
import { requireActorPermission, type Actor } from '@/server/auth/actor'
import {
  invalidateGameRelatedContent,
  invalidateSitemap,
  revalidateByTag,
} from '@/server/cache/invalidation'
import { recordGameSubmissionReviewed } from '@/server/notifications/events/game-events'
import { gameStatsCache } from '@/server/utils/cache'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, TrustAction } from '@orm'
import { type PrismaClient } from '@orm/client'
import { requireGameStatusOverride } from './game-moderation.policy'
import { GameModerationRepository } from './game-moderation.repository'
import { type GameModerationRecord } from './persistence/game-moderation.prisma'

type GameStatusOverride = Pick<z.infer<typeof OverrideGameStatusSchema>, 'gameId' | 'newStatus'>

export class GameModerationService {
  constructor(private readonly repository: GameModerationRepository) {}

  async reviewQueue(input: z.output<typeof MobileAdminGetPendingGamesSchema>) {
    const pagination = resolvePagination(input)
    const { games, total } = await this.repository.reviewQueue({
      search: input.search,
      pagination,
    })
    return { games, pagination: paginationResult(total, pagination) }
  }

  async review(actor: Actor, input: ApproveGameInput) {
    const user = requireActorPermission(actor, PERMISSIONS.APPROVE_GAMES)
    const result = await this.repository.transaction(async (repository, transaction) => {
      const game = await repository.find(input.id)
      if (!game) return ResourceError.game.notFound()
      if (game.status !== ApprovalStatus.PENDING) return ResourceError.game.alreadyProcessed()
      const result = await repository.setStatus(input.id, input.status, user.userId)
      await recordGameSubmissionReviewed(transaction, {
        gameId: game.id,
        submittedBy: game.submittedBy,
        actorId: user.userId,
        oldStatus: game.status,
        newStatus: input.status,
      })
      await applyDecisionTrust(
        TrustService.inTransaction(transaction),
        result,
        input.status,
        user.userId,
        false,
      )
      return result
    })
    this.complete()
    await invalidateStatusChange(result, ApprovalStatus.PENDING)
    return result
  }

  async overrideStatus(actor: Actor, input: GameStatusOverride) {
    const user = requireGameStatusOverride(actor)
    const result = await this.repository.transaction(async (repository, transaction) => {
      const game = await repository.find(input.gameId)
      if (!game) return ResourceError.game.notFound()
      const updated = await repository.overrideStatus(input.gameId, input.newStatus, user.userId)
      await recordGameSubmissionReviewed(transaction, {
        gameId: game.id,
        submittedBy: game.submittedBy,
        actorId: user.userId,
        oldStatus: game.status,
        newStatus: input.newStatus,
      })
      return { updated, previousStatus: game.status }
    })
    gameStatsCache.delete(GAME_STATS_CACHE_KEY)
    await invalidateStatusChange(result.updated, result.previousStatus)
    return result.updated
  }

  async approveMany(actor: Actor, gameIds: string[]) {
    const approved = await this.reviewPending(actor, gameIds, ApprovalStatus.APPROVED)
    Promise.all([
      ...approved.map((game) => invalidateGameRelatedContent(game.id)),
      ...approved.map((game) => revalidateByTag(`game-${game.id}`)),
      invalidateSitemap(),
      revalidateByTag('games'),
    ]).catch((error: unknown) => {
      logger.error('[GameModerationService] Cache invalidation failed:', error)
    })
    return approved.length
  }

  async rejectMany(actor: Actor, gameIds: string[]) {
    return (await this.reviewPending(actor, gameIds, ApprovalStatus.REJECTED)).length
  }

  private async reviewPending(actor: Actor, gameIds: string[], status: GameModerationStatus) {
    const user = requireActorPermission(actor, PERMISSIONS.APPROVE_GAMES)
    const reviewed = await this.repository.transaction(async (repository, transaction) => {
      const games = await repository.pending(gameIds)
      if (games.length === 0)
        return AppError.badRequest(
          `No valid pending games found to ${status === ApprovalStatus.APPROVED ? 'approve' : 'reject'}`,
        )
      await repository.setPendingStatuses(
        games.map((game) => game.id),
        status,
        user.userId,
      )
      const trust = TrustService.inTransaction(transaction)
      for (const game of games) {
        await recordGameSubmissionReviewed(transaction, {
          gameId: game.id,
          submittedBy: game.submittedBy,
          actorId: user.userId,
          oldStatus: game.status,
          newStatus: status,
        })
        await applyDecisionTrust(trust, game, status, user.userId, true)
      }
      return games
    })
    this.complete()
    return reviewed
  }

  private complete() {
    gameStatsCache.delete(GAME_STATS_CACHE_KEY)
  }
}

// Public pages and the sitemap only list approved games, so they change when a game enters or
// leaves APPROVED.
async function invalidateStatusChange(
  game: Pick<GameModerationRecord, 'id' | 'systemId' | 'status'>,
  previousStatus: ApprovalStatus,
) {
  await invalidateGameRelatedContent(game.id)
  if (game.status !== ApprovalStatus.APPROVED && previousStatus !== ApprovalStatus.APPROVED) return
  await invalidateSitemap()
  await revalidateByTag('games')
  await revalidateByTag(`game-${game.id}`)
  await revalidateByTag(`system-${game.systemId}`)
}

async function applyDecisionTrust(
  trust: ReturnType<typeof TrustService.inTransaction>,
  game: GameModerationRecord,
  status: GameModerationStatus,
  actorId: string,
  bulk: boolean,
) {
  if (!game.submittedBy) return
  const approved = status === ApprovalStatus.APPROVED
  await trust.logAction({
    userId: game.submittedBy,
    action: approved ? TrustAction.GAME_SUBMISSION_APPROVED : TrustAction.GAME_SUBMISSION_REJECTED,
    metadata: {
      gameId: game.id,
      gameTitle: game.title,
      systemId: game.systemId,
      ...(approved ? { approvedBy: actorId } : { rejectedBy: actorId }),
      ...(bulk ? { bulkOperation: true } : {}),
    },
  })
}

export function createGameModerationService(prisma: PrismaClient): GameModerationService {
  return new GameModerationService(new GameModerationRepository(prisma))
}
