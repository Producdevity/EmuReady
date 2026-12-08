import { recordUserUnbanned } from '@/server/notifications/events/user-events'
import { UserBansRepository } from '@/server/repositories/user-bans.repository'
import { restoreUserVotes } from '@/server/services/vote-nullification.service'
import { type TrustScoreChange } from '@/server/utils/trust-score-analytics'
import { type Prisma, type UserBan } from '@orm/client'

interface LiftActiveUserBanInput {
  ban: Pick<UserBan, 'id' | 'userId' | 'reason' | 'votesNullified'>
  actorId: string
  notes?: string
  headers?: Headers
}

// Call inside a trust-score transaction. Returns null when the ban was no longer active, so a
// concurrent lift or archive records nothing twice.
export async function liftActiveUserBan(
  tx: Prisma.TransactionClient,
  trustChanges: TrustScoreChange[],
  input: LiftActiveUserBanInput,
) {
  const lifted = await new UserBansRepository(tx).lift(input.ban.id, input.actorId, input.notes)
  if (!lifted) return null
  await recordUserUnbanned(tx, { userId: input.ban.userId, actorId: input.actorId })

  const restorationResult = input.ban.votesNullified
    ? await restoreUserVotes(tx, {
        trustChanges,
        userId: input.ban.userId,
        adminUserId: input.actorId,
        reason: `Ban lifted: ${input.ban.reason}`,
        headers: input.headers,
      })
    : null

  return { lifted, restorationResult }
}
