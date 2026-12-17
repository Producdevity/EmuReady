import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import {
  type UpdateVoteOperation,
  updateListingVoteCounts,
  updatePcListingVoteCounts,
} from '@/server/utils/vote-counts'
import {
  HANDHELD_VOTE_TARGET_SELECT,
  PC_VOTE_TARGET_SELECT,
  VOTE_VALUE_SELECT,
} from './persistence/report-vote.prisma'
import { ReportVoteStore } from './report-vote.store'

export class HandheldVoteStore extends ReportVoteStore {
  readonly reportType = 'handheld'

  protected withClient(prisma: PrismaRepositoryClient) {
    return new HandheldVoteStore(prisma)
  }

  reportAuthor(reportId: string) {
    return this.prisma.listing.findUnique({
      where: { id: reportId },
      select: HANDHELD_VOTE_TARGET_SELECT,
    })
  }

  async findVote(userId: string, listingId: string) {
    const vote = await this.prisma.vote.findUnique({
      where: { userId_listingId: { userId, listingId } },
      select: VOTE_VALUE_SELECT,
    })
    return vote?.value ?? null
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

  updateCounts(
    listingId: string,
    operation: UpdateVoteOperation,
    next: boolean | undefined,
    previous: boolean | undefined,
  ) {
    return updateListingVoteCounts(this.prisma, listingId, operation, next, previous)
  }
}

export class PcVoteStore extends ReportVoteStore {
  readonly reportType = 'pc'

  protected withClient(prisma: PrismaRepositoryClient) {
    return new PcVoteStore(prisma)
  }

  reportAuthor(reportId: string) {
    return this.prisma.pcListing.findUnique({
      where: { id: reportId },
      select: PC_VOTE_TARGET_SELECT,
    })
  }

  async findVote(userId: string, pcListingId: string) {
    const vote = await this.prisma.pcListingVote.findUnique({
      where: { userId_pcListingId: { userId, pcListingId } },
      select: VOTE_VALUE_SELECT,
    })
    return vote?.value ?? null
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

  updateCounts(
    pcListingId: string,
    operation: UpdateVoteOperation,
    next: boolean | undefined,
    previous: boolean | undefined,
  ) {
    return updatePcListingVoteCounts(this.prisma, pcListingId, operation, next, previous)
  }
}
