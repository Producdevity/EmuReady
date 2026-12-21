import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { ApprovalStatus } from '@orm'
import {
  USER_BASIC_PROFILE_SELECT,
  USER_MOBILE_OWN_PROFILE_SELECT,
  USER_TRUST_SELECT,
  USER_TRUST_WITH_NAME_SELECT,
} from './persistence/user-summary.prisma'

export class UserSummaryRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  trust(userId: string) {
    return this.prisma.user.findUnique({ where: { id: userId }, select: USER_TRUST_SELECT })
  }

  trustWithName(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_TRUST_WITH_NAME_SELECT,
    })
  }

  basicProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_BASIC_PROFILE_SELECT,
    })
  }

  ownProfile(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_MOBILE_OWN_PROFILE_SELECT,
    })
  }

  async approvedReportTotals(userId: string) {
    const where = { authorId: userId, status: ApprovalStatus.APPROVED }
    const totals = await Promise.all([
      this.prisma.listing.aggregate({ where, _count: true, _sum: { voteCount: true } }),
      this.prisma.pcListing.aggregate({ where, _count: true, _sum: { voteCount: true } }),
    ])
    return {
      reportCount: totals.reduce((sum, total) => sum + total._count, 0),
      receivedVoteCount: totals.reduce((sum, total) => sum + (total._sum.voteCount ?? 0), 0),
    }
  }

  async receivedVoteRows(userId: string) {
    const [handheld, pc] = await Promise.all([
      this.prisma.vote.count({ where: { listing: { authorId: userId } } }),
      this.prisma.pcListingVote.count({ where: { pcListing: { authorId: userId } } }),
    ])
    return handheld + pc
  }
}
