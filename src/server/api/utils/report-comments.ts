import { createReportCommentService } from '@/features/reports/comments/server/report-comment.service'
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { type PrismaClient } from '@orm/client'

export function handheldReportComments(prisma: PrismaClient) {
  return createReportCommentService(prisma, 'handheld', createUserBlockService(prisma))
}

export function pcReportComments(prisma: PrismaClient) {
  return createReportCommentService(prisma, 'pc', createUserBlockService(prisma))
}
