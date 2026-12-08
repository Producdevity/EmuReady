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
  const bans = new UserBansRepository(tx)
  const lifted = await bans.lift(input.ban.id, input.actorId, input.notes)
  if (!lifted) return null
  await recordUserUnbanned(tx, { userId: input.ban.userId, actorId: input.actorId })

  // Nullified votes are not tied to a ban, so they are restored only when the last ban that
  // nullified them is lifted.
  const restoreVotes =
    input.ban.votesNullified &&
    !(await bans.hasOtherVoteNullifyingBan(input.ban.userId, input.ban.id))
  const restorationResult = restoreVotes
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
