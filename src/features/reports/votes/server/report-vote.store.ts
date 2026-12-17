import { type ListingType } from '@/schemas/common'
import { recordReportVoted } from '@/server/notifications/events/report-events'
import { type VoteAction } from '@/server/notifications/events/vote-actions'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { isUserBanned } from '@/server/utils/query-builders'
import { updateReportVoteCounts, type VoteCountChange } from '@/server/utils/vote-counts'
import { handleListingVoteTrustEffects } from '@/server/utils/vote-trust-effects'

export abstract class ReportVoteStore extends PrismaRepository {
  abstract readonly reportType: ListingType

  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  protected abstract withClient(prisma: PrismaRepositoryClient): ReportVoteStore

  abstract reportAuthor(reportId: string): Promise<{ authorId: string | null } | null>
  abstract findVote(userId: string, reportId: string): Promise<boolean | null>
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

  async userExists(userId: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } })
    return user !== null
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
    await recordReportVoted(this.prisma, {
      listingId: input.reportId,
      listingType: this.reportType,
      userId: input.voterId,
      action: input.action,
      value: input.value,
    })
  }
}
