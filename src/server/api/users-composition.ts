import { AccountDeletionRepository } from '@/features/accounts/server/account-deletion.repository'
import { AccountDeletionService } from '@/features/accounts/server/account-deletion.service'
import { AccountIdentityRepository } from '@/features/accounts/server/account-identity.repository'
import {
  recountCommentScores,
  recountReportVotes,
} from '@/features/reports/votes/server/vote-counts'
import { ConnectionsRepository } from '@/features/social/server/connections.repository'
import { UserRepository } from '@/features/users/server/user.repository'
import { UserService } from '@/features/users/server/user.service'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { type PrismaClient } from '@orm/client'

export function createAccountDeletionRepository(prisma: PrismaClient): AccountDeletionRepository {
  return new AccountDeletionRepository(prisma, {
    reports: recountReportVotes,
    comments: recountCommentScores,
  })
}

export function createAccountDeletionService(prisma: PrismaClient): AccountDeletionService {
  return new AccountDeletionService(
    createAccountDeletionRepository(prisma),
    new AccountIdentityRepository(prisma),
  )
}

export function createUserService(prisma: PrismaClient): UserService {
  return new UserService(
    new UserRepository(prisma),
    (userId) => createAccountDeletionService(prisma).deleteAccount(userId),
    new UserBlockRepository(prisma),
    new VerifiedDeveloperRepository(prisma),
    (userId, access) => new ConnectionsRepository(prisma).followCounts(userId, access),
  )
}
