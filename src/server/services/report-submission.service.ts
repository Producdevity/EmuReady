import { ResourceError } from '@/lib/errors'
import { recordAbuseReportCreated } from '@/server/notifications/events/report-events'
import { type PrismaClient, type ReportReason } from '@orm/client'

type CreateListingReportInput = {
  listingId: string
  reason: ReportReason
  description?: string
  reportedById: string
}

type CreatePcListingReportInput = {
  pcListingId: string
  reason: ReportReason
  description?: string
  reportedById: string
}

export class ReportSubmissionService {
  constructor(private readonly prisma: PrismaClient) {}

  async createListingReport(input: CreateListingReportInput) {
    const listing = await this.prisma.listing.findUnique({
      where: { id: input.listingId },
      select: { authorId: true },
    })

    if (!listing) return ResourceError.listing.notFound()

    if (listing.authorId === input.reportedById) {
      return ResourceError.listingReport.cannotReportOwnListing()
    }

    const existingReport = await this.prisma.listingReport.findUnique({
      where: {
        listingId_reportedById: {
          listingId: input.listingId,
          reportedById: input.reportedById,
        },
      },
    })

    if (existingReport) return ResourceError.listingReport.alreadyExists()

    return this.prisma.$transaction(async (tx) => {
      const report = await tx.listingReport.create({
        data: {
          listingId: input.listingId,
          reportedById: input.reportedById,
          reason: input.reason,
          description: input.description?.trim(),
        },
        include: {
          listing: {
            include: {
              game: { select: { title: true } },
              author: { select: { name: true } },
            },
          },
        },
      })
      await recordAbuseReportCreated(tx, {
        reportType: 'handheld',
        reportId: input.listingId,
        abuseReportId: report.id,
        reporterId: input.reportedById,
      })
      return report
    })
  }

  async createPcListingReport(input: CreatePcListingReportInput) {
    const pcListing = await this.prisma.pcListing.findUnique({
      where: { id: input.pcListingId },
      select: { authorId: true },
    })

    if (!pcListing) return ResourceError.pcListing.notFound()

    if (pcListing.authorId === input.reportedById) {
      return ResourceError.pcListingReport.cannotReportOwnListing()
    }

    const existingReport = await this.prisma.pcListingReport.findUnique({
      where: {
        pcListingId_reportedById: {
          pcListingId: input.pcListingId,
          reportedById: input.reportedById,
        },
      },
    })

    if (existingReport) return ResourceError.pcListingReport.alreadyExists()

    return this.prisma.$transaction(async (tx) => {
      const report = await tx.pcListingReport.create({
        data: {
          pcListingId: input.pcListingId,
          reportedById: input.reportedById,
          reason: input.reason,
          description: input.description?.trim(),
        },
        include: {
          pcListing: {
            include: {
              game: { select: { title: true } },
              author: { select: { name: true } },
            },
          },
        },
      })
      await recordAbuseReportCreated(tx, {
        reportType: 'pc',
        reportId: input.pcListingId,
        abuseReportId: report.id,
        reporterId: input.reportedById,
      })
      return report
    })
  }
}
