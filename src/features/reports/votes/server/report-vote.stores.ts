import { type ReportWhere } from '@/features/reports/server/report-visibility.policy'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import {
  HANDHELD_VOTE_TARGET_SELECT,
  PC_VOTE_TARGET_SELECT,
  VOTE_STATE_SELECT,
} from './persistence/report-vote.prisma'
import { ReportVoteStore } from './report-vote.store'

export class HandheldVoteStore extends ReportVoteStore {
  readonly reportType = 'handheld'

  protected withClient(prisma: PrismaRepositoryClient) {
    return new HandheldVoteStore(prisma)
  }

  voteTarget(where: ReportWhere) {
    return this.prisma.listing.findFirst({
      where,
      select: HANDHELD_VOTE_TARGET_SELECT,
    })
  }

  findVote(userId: string, listingId: string) {
    return this.prisma.vote.findUnique({
      where: { userId_listingId: { userId, listingId } },
      select: VOTE_STATE_SELECT,
    })
  }

  async createVote(userId: string, listingId: string, value: boolean) {
    await this.prisma.vote.create({ data: { userId, listingId, value } })
  }

  async changeVote(userId: string, listingId: string, value: boolean) {
    await this.prisma.vote.update({
      where: { userId_listingId: { userId, listingId } },
      data: { value },
    })
  }

  async deleteVote(userId: string, listingId: string) {
    await this.prisma.vote.delete({ where: { userId_listingId: { userId, listingId } } })
  }
}

export class PcVoteStore extends ReportVoteStore {
  readonly reportType = 'pc'

  protected withClient(prisma: PrismaRepositoryClient) {
    return new PcVoteStore(prisma)
  }

  voteTarget(where: ReportWhere) {
    return this.prisma.pcListing.findFirst({
      where,
      select: PC_VOTE_TARGET_SELECT,
    })
  }

  findVote(userId: string, pcListingId: string) {
    return this.prisma.pcListingVote.findUnique({
      where: { userId_pcListingId: { userId, pcListingId } },
      select: VOTE_STATE_SELECT,
    })
  }

  async createVote(userId: string, pcListingId: string, value: boolean) {
    await this.prisma.pcListingVote.create({ data: { userId, pcListingId, value } })
  }

  async changeVote(userId: string, pcListingId: string, value: boolean) {
    await this.prisma.pcListingVote.update({
      where: { userId_pcListingId: { userId, pcListingId } },
      data: { value },
    })
  }

  async deleteVote(userId: string, pcListingId: string) {
    await this.prisma.pcListingVote.delete({
      where: { userId_pcListingId: { userId, pcListingId } },
    })
  }
}
