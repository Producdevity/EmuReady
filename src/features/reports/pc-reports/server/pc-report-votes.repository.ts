import { recordReportVoted } from '@/server/notifications/events/report-events'
import { type VoteAction } from '@/server/notifications/events/vote-actions'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { isUserBanned } from '@/server/utils/query-builders'
import { updatePcListingVoteCounts } from '@/server/utils/vote-counts'
import { handleListingVoteTrustEffects } from '@/server/utils/vote-trust-effects'
import { PC_REPORT_VOTE_TARGET_SELECT } from './persistence/pc-reports.prisma'

type VoteCountOperation = 'create' | 'update' | 'delete'

export class PcReportVotesRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  transaction<T>(operation: (repository: PcReportVotesRepository) => Promise<T>): Promise<T> {
    return this.inTransaction((tx) => operation(new PcReportVotesRepository(tx)))
  }

  isBanned(userId: string): Promise<boolean> {
    return isUserBanned(this.prisma, userId)
  }

  reportVoteTarget(pcListingId: string) {
    return this.prisma.pcListing.findUnique({
      where: { id: pcListingId },
      select: PC_REPORT_VOTE_TARGET_SELECT,
    })
  }

  findReportVote(userId: string, pcListingId: string) {
    return this.prisma.pcListingVote.findUnique({
      where: { userId_pcListingId: { userId, pcListingId } },
      select: { value: true },
    })
  }

  async createReportVote(userId: string, pcListingId: string, value: boolean): Promise<void> {
    await this.prisma.pcListingVote.create({ data: { userId, pcListingId, value } })
  }

  async changeReportVote(userId: string, pcListingId: string, value: boolean): Promise<void> {
    await this.prisma.pcListingVote.update({
      where: { userId_pcListingId: { userId, pcListingId } },
      data: { value },
    })
  }

  async deleteReportVote(userId: string, pcListingId: string): Promise<void> {
    await this.prisma.pcListingVote.delete({
      where: { userId_pcListingId: { userId, pcListingId } },
    })
  }

  updateReportVoteCounts(
    pcListingId: string,
    operation: VoteCountOperation,
    next: boolean | undefined,
    previous: boolean | undefined,
  ): Promise<void> {
    return updatePcListingVoteCounts(this.prisma, pcListingId, operation, next, previous)
  }

  async applyReportVoteEffects(input: {
    action: VoteAction
    value: boolean
    previousValue: boolean | null
    userId: string
    pcListingId: string
    authorId: string | null
  }): Promise<void> {
    await handleListingVoteTrustEffects({
      tx: this.prisma,
      action: input.action,
      currentValue: input.value,
      previousValue: input.previousValue,
      userId: input.userId,
      listingId: input.pcListingId,
      listingType: 'pc',
      authorId: input.authorId,
    })
    await recordReportVoted(this.prisma, {
      listingId: input.pcListingId,
      listingType: 'pc',
      userId: input.userId,
      action: input.action,
      value: input.value,
    })
  }
}
