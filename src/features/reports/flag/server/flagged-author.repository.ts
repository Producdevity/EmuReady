import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { Prisma, type ReportStatus } from '@orm/client'
import {
  HANDHELD_AUTHOR_FLAG_SELECT,
  PC_AUTHOR_FLAG_SELECT,
} from './persistence/report-flag.prisma'

export class FlaggedAuthorRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async counts(authorId: string) {
    const [handheldFlags, pcFlags, flaggedHandheld, flaggedPc] = await Promise.all([
      this.prisma.listingReport.count({ where: { listing: { authorId, ...NOT_DELETED } } }),
      this.prisma.pcListingReport.count({ where: { pcListing: { authorId, ...NOT_DELETED } } }),
      this.prisma.listing.count({ where: { authorId, ...NOT_DELETED, reports: { some: {} } } }),
      this.prisma.pcListing.count({ where: { authorId, ...NOT_DELETED, reports: { some: {} } } }),
    ])
    return { flags: handheldFlags + pcFlags, flaggedReports: flaggedHandheld + flaggedPc }
  }

  async newest(query: { authorId: string; status?: ReportStatus; take: number }) {
    const status = query.status ? { status: query.status } : {}
    const handheldWhere = { ...status, listing: { authorId: query.authorId, ...NOT_DELETED } }
    const pcWhere = { ...status, pcListing: { authorId: query.authorId, ...NOT_DELETED } }
    const [handheld, pc, handheldTotal, pcTotal] = await Promise.all([
      this.prisma.listingReport.findMany({
        where: handheldWhere,
        select: HANDHELD_AUTHOR_FLAG_SELECT,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        take: query.take,
      }),
      this.prisma.pcListingReport.findMany({
        where: pcWhere,
        select: PC_AUTHOR_FLAG_SELECT,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        take: query.take,
      }),
      this.prisma.listingReport.count({ where: handheldWhere }),
      this.prisma.pcListingReport.count({ where: pcWhere }),
    ])
    return { handheld, pc, total: handheldTotal + pcTotal }
  }
}
