import { DELETION_FIELDS } from '@/features/reports/server/persistence/report-deletion.prisma'
import {
  HANDHELD_REPORT_DETAIL_SELECT,
  PC_REPORT_DETAIL_SELECT,
  PC_REPORT_VERIFICATIONS_SELECT,
} from '@/features/reports/server/persistence/report-list.prisma'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type Prisma } from '@orm/client'

export class ReportDetailRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  handheld(where: Prisma.ListingWhereInput) {
    return this.prisma.listing.findFirst({ where, select: HANDHELD_REPORT_DETAIL_SELECT })
  }

  pc(where: Prisma.PcListingWhereInput) {
    return this.prisma.pcListing.findFirst({ where, select: PC_REPORT_DETAIL_SELECT })
  }

  handheldForReview(where: Prisma.ListingWhereInput) {
    return this.prisma.listing.findFirst({
      where,
      select: { ...HANDHELD_REPORT_DETAIL_SELECT, ...DELETION_FIELDS },
    })
  }

  pcForReview(where: Prisma.PcListingWhereInput) {
    return this.prisma.pcListing.findFirst({
      where,
      select: { ...PC_REPORT_DETAIL_SELECT, ...DELETION_FIELDS },
    })
  }

  pcVerifications(where: Prisma.PcListingWhereInput) {
    return this.prisma.pcListing.findFirst({ where, select: PC_REPORT_VERIFICATIONS_SELECT })
  }
}
