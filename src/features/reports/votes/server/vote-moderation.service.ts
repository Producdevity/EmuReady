import { type z } from 'zod'
import {
  nullifyUserVotes,
  restoreUserVotes,
} from '@/features/reports/votes/server/vote-nullification.service'
import { ResourceError } from '@/lib/errors'
import {
  type NullifyUserVotesSchema,
  type RestoreUserVotesSchema,
} from '@/schemas/voteInvestigation'
import { type RoleHolder } from '@/server/auth/actor'
import { withTrustScoreTransaction } from '@/server/services/trust-score-transaction.service'
import { canModerateUser } from '@/utils/permission-system'
import { type Prisma, type PrismaClient } from '@orm/client'
import { VoteNullificationRepository } from './vote-nullification.repository'

interface ModerationRequest {
  actor: RoleHolder
  headers?: Headers
}

class VoteModerationService {
  constructor(private readonly prisma: PrismaClient) {}

  nullify(input: z.output<typeof NullifyUserVotesSchema>, { actor, headers }: ModerationRequest) {
    return withTrustScoreTransaction(this.prisma, async (tx) => {
      await this.assertVotesCanChange(tx, input.userId, actor)
      return nullifyUserVotes(tx, { ...input, actorId: actor.id, headers })
    })
  }

  restore(input: z.output<typeof RestoreUserVotesSchema>, { actor, headers }: ModerationRequest) {
    return withTrustScoreTransaction(this.prisma, async (tx) => {
      await this.assertVotesCanChange(tx, input.userId, actor)
      return restoreUserVotes(tx, { ...input, actorId: actor.id, headers })
    })
  }

  private async assertVotesCanChange(
    tx: Prisma.TransactionClient,
    voterId: string,
    actor: RoleHolder,
  ) {
    const voterRole = await new VoteNullificationRepository(tx).voterRole(voterId)
    if (!voterRole) return ResourceError.user.notFound()
    if (!canModerateUser(actor.role, voterRole)) return ResourceError.user.cannotChangeVotes()
  }
}

export function createVoteModerationService(prisma: PrismaClient) {
  return new VoteModerationService(prisma)
}
