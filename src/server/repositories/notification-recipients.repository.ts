import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import type { ListingType } from '@/schemas/common'
import type { Prisma } from '@orm'

const REPORT_AUTHOR_SELECT = {
  authorId: true,
} satisfies Prisma.ListingSelect & Prisma.PcListingSelect

const COMMENT_AUTHOR_SELECT = {
  userId: true,
} satisfies Prisma.CommentSelect & Prisma.PcListingCommentSelect

export class NotificationRecipientsRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async findReportAuthor(reportType: ListingType, reportId: string): Promise<string | null> {
    const report =
      reportType === 'pc'
        ? await this.prisma.pcListing.findUnique({
            where: { id: reportId },
            select: REPORT_AUTHOR_SELECT,
          })
        : await this.prisma.listing.findUnique({
            where: { id: reportId },
            select: REPORT_AUTHOR_SELECT,
          })
    return report?.authorId ?? null
  }

  async findCommentAuthor(reportType: ListingType, commentId: string): Promise<string | null> {
    const comment =
      reportType === 'pc'
        ? await this.prisma.pcListingComment.findUnique({
            where: { id: commentId },
            select: COMMENT_AUTHOR_SELECT,
          })
        : await this.prisma.comment.findUnique({
            where: { id: commentId },
            select: COMMENT_AUTHOR_SELECT,
          })
    return comment?.userId ?? null
  }
}
