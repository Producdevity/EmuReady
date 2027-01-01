import { type z } from 'zod'
import {
  nullifyUserVotes,
  restoreUserVotes,
} from '@/features/reports/votes/server/vote-nullification.service'
import { AppError, ResourceError } from '@/lib/errors'
import {
  type CreateUserBanSchema,
  type GetUserBansSchema,
  type LiftUserBanSchema,
  type UpdateUserBanSchema,
} from '@/schemas/userBan'
import { type RoleHolder } from '@/server/auth/actor'
import { recordUserBanned, recordUserUnbanned } from '@/server/notifications/events/user-events'
import { assertBanActionRole } from '@/server/policies/user-ban.policy'
import { appendBanNote, UserBansRepository } from '@/server/repositories/user-bans.repository'
import { buildDiff, logAudit } from '@/server/services/audit.service'
import { withTrustScoreTransaction } from '@/server/services/trust-score-transaction.service'
import { isUserBanned } from '@/server/utils/query-builders'
import { canModerateUser } from '@/utils/permission-system'
import {
  AuditAction,
  AuditEntityType,
  type Prisma,
  type PrismaClient,
  type UserBan,
} from '@orm/client'

interface BanRequest {
  actor: RoleHolder
  headers?: Headers
}

function auditedFields({ reason, notes, expiresAt, isActive }: UserBan) {
  return { reason, notes, expiresAt, isActive }
}

function assertFutureExpiry(expiresAt: Date | undefined) {
  if (expiresAt && expiresAt <= new Date()) {
    AppError.badRequest('Expiration date must be in the future')
  }
}

class UserBanService {
  private readonly bans: UserBansRepository

  constructor(private readonly prisma: PrismaClient) {
    this.bans = new UserBansRepository(prisma)
  }

  stats() {
    return this.bans.stats()
  }

  list(input: z.output<typeof GetUserBansSchema>) {
    return this.bans.list(input)
  }

  async byId(id: string) {
    return (await this.bans.byId(id)) ?? ResourceError.userBan.notFound()
  }

  status(userId: string) {
    return this.bans.status(userId)
  }

  authorReports(userId: string) {
    return this.bans.authorReports(userId)
  }

  async create(input: z.output<typeof CreateUserBanSchema>, request: BanRequest) {
    const { nullifyVotes, ...ban } = input
    const { actor, headers } = request

    assertBanActionRole(actor.role, 'create')
    if (ban.userId === actor.id) return ResourceError.userBan.insufficientPermissions()
    await this.assertBannable(this.bans, ban.userId, actor)
    assertFutureExpiry(ban.expiresAt)

    const { created, nullificationResult } = await withTrustScoreTransaction(
      this.prisma,
      async (tx) => {
        const bans = new UserBansRepository(tx)
        await this.assertBannable(bans, ban.userId, actor)
        if (await isUserBanned(tx, ban.userId)) return ResourceError.userBan.alreadyBanned()

        const created = await bans.create({
          ...ban,
          bannedById: actor.id,
          votesNullified: nullifyVotes,
        })
        await recordUserBanned(tx, {
          userId: ban.userId,
          actorId: actor.id,
          expiresAt: created.expiresAt,
        })
        const nullificationResult = nullifyVotes
          ? await nullifyUserVotes(tx, {
              userId: ban.userId,
              actorId: actor.id,
              reason: `Ban: ${ban.reason}`,
              includeCommentVotes: true,
              headers,
            })
          : null
        return { created, nullificationResult }
      },
    )

    await this.audit(AuditAction.BAN, created, request, {
      reason: ban.reason,
      expiresAt: ban.expiresAt,
      ...(nullificationResult ? { nullificationResult } : {}),
    })
    return created
  }

  async update(input: z.output<typeof UpdateUserBanSchema>, request: BanRequest) {
    const { id, isActive, ...changes } = input

    assertBanActionRole(request.actor.role, 'update')
    const ban = await this.manageableBan(id, request.actor)
    if (isActive !== undefined) {
      return AppError.operationNotAllowed('Use lift endpoint to change ban status')
    }
    assertFutureExpiry(changes.expiresAt)

    const updated = await this.bans.update(id, changes)

    await this.audit(AuditAction.UPDATE, updated, request, {
      fieldsUpdated: Object.keys(changes),
      diff: buildDiff(auditedFields(ban), auditedFields(updated)),
    })
    return updated
  }

  async lift(input: z.output<typeof LiftUserBanSchema>, request: BanRequest) {
    assertBanActionRole(request.actor.role, 'lift')
    const ban = await this.manageableBan(input.id, request.actor)
    if (!ban.isActive) return ResourceError.userBan.alreadyInactive()

    const { lifted, restorationResult } = await withTrustScoreTransaction(
      this.prisma,
      async (tx) =>
        (await this.liftActive(tx, ban, request, input.notes)) ??
        ResourceError.userBan.alreadyInactive(),
    )

    await this.audit(AuditAction.UNBAN, lifted, request, {
      notes: input.notes || undefined,
      diff: buildDiff(auditedFields(ban), auditedFields(lifted)),
      ...(restorationResult ? { restorationResult } : {}),
    })
    return lifted
  }

  /** Archiving an active ban lifts it first, with the same effects as lifting it. */
  async archive(id: string, request: BanRequest) {
    const { actor } = request
    assertBanActionRole(actor.role, 'archive')
    const ban = await this.manageableBan(id, actor)
    const archiveNote = `Archived by ${actor.id} on ${new Date().toISOString()}`

    const { archived, restorationResult } = await withTrustScoreTransaction(
      this.prisma,
      async (tx) => {
        const lift = ban.isActive ? await this.liftActive(tx, ban, request) : null
        const bans = new UserBansRepository(tx)
        const current = lift?.lifted ?? (await bans.byId(id)) ?? ResourceError.userBan.notFound()
        const archived = await bans.update(id, {
          isActive: false,
          unbannedAt: current.unbannedAt ?? new Date(),
          unbannedById: current.unbannedById ?? actor.id,
          notes: appendBanNote(current.notes, archiveNote),
        })
        return { archived, restorationResult: lift?.restorationResult ?? null }
      },
    )

    await this.audit(AuditAction.ARCHIVE, archived, request, {
      archived: true,
      diff: buildDiff(auditedFields(ban), auditedFields(archived)),
      ...(restorationResult ? { restorationResult } : {}),
    })
    return archived
  }

  private async assertBannable(bans: UserBansRepository, userId: string, actor: RoleHolder) {
    const targetRole = await bans.userRole(userId)
    if (!targetRole) return ResourceError.user.notFound()
    if (!canModerateUser(actor.role, targetRole)) return ResourceError.userBan.cannotBanHigherRole()
  }

  private async manageableBan(id: string, actor: RoleHolder) {
    const ban = await this.byId(id)
    const targetRole = await this.bans.userRole(ban.userId)
    if (!targetRole || !canModerateUser(actor.role, targetRole)) {
      return ResourceError.userBan.insufficientPermissions()
    }
    return ban
  }

  /** Returns null when a concurrent lift or archive won, so nothing is recorded twice. */
  private async liftActive(
    tx: Prisma.TransactionClient,
    ban: Pick<UserBan, 'id' | 'userId' | 'reason' | 'votesNullified'>,
    { actor, headers }: BanRequest,
    notes?: string,
  ) {
    const bans = new UserBansRepository(tx)
    const lifted = await bans.lift(ban.id, actor.id, notes)
    if (!lifted) return null
    await recordUserUnbanned(tx, { userId: ban.userId, actorId: actor.id })

    // Nullified votes are not tied to a ban, so only lifting the last ban that nullified them
    // restores them.
    const restoreVotes =
      ban.votesNullified && !(await bans.hasOtherVoteNullifyingBan(ban.userId, ban.id))
    const restorationResult = restoreVotes
      ? await restoreUserVotes(tx, {
          userId: ban.userId,
          actorId: actor.id,
          reason: `Ban lifted: ${ban.reason}`,
          headers,
        })
      : null

    return { lifted, restorationResult }
  }

  private async audit(
    action: AuditAction,
    ban: Pick<UserBan, 'id' | 'userId'>,
    { actor, headers }: BanRequest,
    metadata: Record<string, unknown>,
  ) {
    await logAudit(this.prisma, {
      actorId: actor.id,
      action,
      entityType: AuditEntityType.USER_BAN,
      entityId: ban.id,
      targetUserId: ban.userId,
      metadata,
      headers,
    })
  }
}

export function createUserBanService(prisma: PrismaClient) {
  return new UserBanService(prisma)
}
