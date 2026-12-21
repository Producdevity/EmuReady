import { type z } from 'zod'
import {
  nullifyUserVotes,
  restoreUserVotes,
} from '@/features/reports/votes/server/vote-nullification.service'
import {
  type NullifyUserVotesSchema,
  type RestoreUserVotesSchema,
} from '@/schemas/voteInvestigation'
import { withTrustScoreTransaction } from '@/server/services/trust-score-transaction.service'
import { type PrismaClient } from '@orm/client'

interface ModerationRequest {
  actorId: string
  headers?: Headers
}

class VoteModerationService {
  constructor(private readonly prisma: PrismaClient) {}

  nullify(input: z.output<typeof NullifyUserVotesSchema>, { actorId, headers }: ModerationRequest) {
    return withTrustScoreTransaction(this.prisma, (tx) =>
      nullifyUserVotes(tx, { ...input, adminUserId: actorId, headers }),
    )
  }

  restore(input: z.output<typeof RestoreUserVotesSchema>, { actorId, headers }: ModerationRequest) {
    return withTrustScoreTransaction(this.prisma, (tx) =>
      restoreUserVotes(tx, { ...input, adminUserId: actorId, headers }),
    )
  }
}

export function createVoteModerationService(prisma: PrismaClient) {
  return new VoteModerationService(prisma)
}
