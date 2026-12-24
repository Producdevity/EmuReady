import { type ReportWhere } from '@/features/reports/server/report-visibility.policy'
import { type VoteState } from '@/features/reports/server/report-vote.policy'
import { handleListingVoteTrustEffects } from '@/features/reports/server/vote-trust-effects'
import { type ListingType } from '@/schemas/common'
import { recordReportVoted } from '@/server/notifications/events/report-events'
import { type VoteAction } from '@/server/notifications/events/vote-actions'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { isUserBanned } from '@/server/utils/query-builders'
import { type ApprovalStatus } from '@orm/client'
import { updateReportVoteCounts, type VoteCountChange } from './vote-counts'

export interface VoteTarget {
  authorId: string | null
  status: ApprovalStatus
  emulatorId: string
}

export abstract class ReportVoteStore extends PrismaRepository {
  abstract readonly reportType: ListingType

  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  protected abstract withClient(prisma: PrismaRepositoryClient): ReportVoteStore

  abstract voteTarget(where: ReportWhere): Promise<VoteTarget | null>
  abstract findVote(userId: string, reportId: string): Promise<VoteState | null>
  abstract createVote(userId: string, reportId: string, value: boolean): Promise<void>
  abstract changeVote(userId: string, reportId: string, value: boolean): Promise<void>
  abstract deleteVote(userId: string, reportId: string): Promise<void>

  updateCounts(reportId: string, change: VoteCountChange): Promise<void> {
    return updateReportVoteCounts(this.prisma, this.reportType, reportId, change)
  }

  transaction<T>(operation: (store: ReportVoteStore) => Promise<T>): Promise<T> {
    return this.inTransaction((tx) => operation(this.withClient(tx)))
  }

  isBanned(userId: string): Promise<boolean> {
    return isUserBanned(this.prisma, userId)
  }

  async recordVoted(input: {
    action: VoteAction
    value: boolean
    previousValue: boolean | null
    voterId: string
    reportId: string
    authorId: string | null
  }): Promise<void> {
    await handleListingVoteTrustEffects({
      tx: this.prisma,
      action: input.action,
      currentValue: input.value,
      previousValue: input.previousValue,
      userId: input.voterId,
      listingId: input.reportId,
      listingType: this.reportType,
      authorId: input.authorId,
    })
    await recordReportVoted(this.requireTransaction(), {
      listingId: input.reportId,
      listingType: this.reportType,
      userId: input.voterId,
      action: input.action,
      value: input.value,
    })
  }
}
