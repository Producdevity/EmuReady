import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  EXPORT_HANDHELD_COMMENT_SELECT,
  EXPORT_HANDHELD_COMMENT_VOTE_SELECT,
  EXPORT_HANDHELD_REPORT_INCLUDE,
  EXPORT_HANDHELD_VOTE_SELECT,
  EXPORT_PC_COMMENT_SELECT,
  EXPORT_PC_COMMENT_VOTE_SELECT,
  EXPORT_PC_REPORT_INCLUDE,
  EXPORT_PC_VOTE_SELECT,
  EXPORT_PROFILE_SELECT,
  EXPORT_REPORT_OMIT,
  EXPORT_USER_FLAG_SELECT,
} from './persistence/account-export.prisma'

export class AccountExportRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  profile(clerkId: string) {
    return this.prisma.user.findUnique({ where: { clerkId }, select: EXPORT_PROFILE_SELECT })
  }

  async content(userId: string) {
    const [
      listings,
      pcListings,
      comments,
      pcComments,
      votes,
      pcVotes,
      commentVotes,
      pcCommentVotes,
      userFlags,
    ] = await Promise.all([
      this.prisma.listing.findMany({
        where: { authorId: userId },
        omit: EXPORT_REPORT_OMIT,
        include: EXPORT_HANDHELD_REPORT_INCLUDE,
      }),
      this.prisma.pcListing.findMany({
        where: { authorId: userId },
        omit: EXPORT_REPORT_OMIT,
        include: EXPORT_PC_REPORT_INCLUDE,
      }),
      this.prisma.comment.findMany({ where: { userId }, select: EXPORT_HANDHELD_COMMENT_SELECT }),
      this.prisma.pcListingComment.findMany({
        where: { userId },
        select: EXPORT_PC_COMMENT_SELECT,
      }),
      this.prisma.vote.findMany({ where: { userId }, select: EXPORT_HANDHELD_VOTE_SELECT }),
      this.prisma.pcListingVote.findMany({ where: { userId }, select: EXPORT_PC_VOTE_SELECT }),
      this.prisma.commentVote.findMany({
        where: { userId },
        select: EXPORT_HANDHELD_COMMENT_VOTE_SELECT,
      }),
      this.prisma.pcListingCommentVote.findMany({
        where: { userId },
        select: EXPORT_PC_COMMENT_VOTE_SELECT,
      }),
      this.prisma.userFlag.findMany({
        where: { reportedById: userId },
        select: EXPORT_USER_FLAG_SELECT,
      }),
    ])
    return {
      listings,
      pcListings,
      comments,
      pcComments,
      votes,
      pcVotes,
      commentVotes,
      pcCommentVotes,
      userFlags,
    }
  }
}
