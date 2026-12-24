import { AppError, ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { recordDeveloperVerified } from '@/server/notifications/events/report-events'
import { PrismaWriteRepository } from '@/server/persistence/prisma.repository'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { TrustScoreRepository } from '@/server/repositories/trust-score.repository'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { withRetryTransaction } from '@/server/utils/transactions'
import { Prisma } from '@orm'
import { type PrismaClient } from '@orm/client'
import {
  HANDHELD_REPORT_SELECT,
  HANDHELD_VERIFICATION_SELECT,
  MOBILE_DEVELOPER_VERIFICATIONS_INCLUDE,
  MOBILE_REPORT_VERIFICATIONS_INCLUDE,
  PC_REPORT_SELECT,
  PC_VERIFICATION_SELECT,
  VERIFICATION_ORDER,
  verificationTrustWhere,
  type HandheldVerificationRecord,
  type PcVerificationRecord,
  type VerificationTarget,
} from './persistence/developer-verification.prisma'

function fromHandheld(record: HandheldVerificationRecord) {
  return {
    id: record.id,
    reportId: record.listingId,
    authorId: record.listing.authorId,
    verifiedBy: record.verifiedBy,
    verifiedAt: record.verifiedAt,
    notes: record.notes,
    developer: record.developer,
  }
}

function fromPc(record: PcVerificationRecord) {
  return {
    id: record.id,
    reportId: record.pcListingId,
    authorId: record.pcListing.authorId,
    verifiedBy: record.verifiedBy,
    verifiedAt: record.verifiedAt,
    notes: record.notes,
    developer: record.developer,
  }
}

export type DeveloperVerification = ReturnType<typeof fromHandheld>

export class DeveloperVerificationRepository extends PrismaWriteRepository<ListingType> {
  constructor(
    private readonly owner: PrismaClient,
    private readonly transactionClient: Prisma.TransactionClient | null = null,
  ) {
    super(transactionClient ?? owner)
  }

  transaction<T>(operation: (repository: DeveloperVerificationRepository) => Promise<T>) {
    if (this.transactionClient !== null) {
      return AppError.internalError('Developer verification requires a transaction owner')
    }
    return withRetryTransaction(
      this.owner,
      (tx) => operation(new DeveloperVerificationRepository(this.owner, tx)),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    )
  }

  async findReport(reportType: ListingType, reportId: string) {
    return reportType === 'handheld'
      ? this.prisma.listing.findUnique({
          where: { id: reportId, ...NOT_DELETED },
          select: HANDHELD_REPORT_SELECT,
        })
      : this.prisma.pcListing.findUnique({
          where: { id: reportId, ...NOT_DELETED },
          select: PC_REPORT_SELECT,
        })
  }

  async find(reportType: ListingType, verificationId: string) {
    if (reportType === 'handheld') {
      const record = await this.prisma.listingDeveloperVerification.findUnique({
        where: { id: verificationId, listing: NOT_DELETED },
        select: HANDHELD_VERIFICATION_SELECT,
      })
      return record ? fromHandheld(record) : null
    }
    const record = await this.prisma.pcListingDeveloperVerification.findUnique({
      where: { id: verificationId, pcListing: NOT_DELETED },
      select: PC_VERIFICATION_SELECT,
    })
    return record ? fromPc(record) : null
  }

  async findByDeveloper(target: VerificationTarget) {
    if (target.reportType === 'handheld') {
      const record = await this.prisma.listingDeveloperVerification.findUnique({
        where: {
          listingId_verifiedBy: { listingId: target.reportId, verifiedBy: target.developerId },
        },
        select: HANDHELD_VERIFICATION_SELECT,
      })
      return record ? fromHandheld(record) : null
    }
    const record = await this.prisma.pcListingDeveloperVerification.findUnique({
      where: {
        pcListingId_verifiedBy: { pcListingId: target.reportId, verifiedBy: target.developerId },
      },
      select: PC_VERIFICATION_SELECT,
    })
    return record ? fromPc(record) : null
  }

  handheldReportVerifications(listingId: string) {
    return this.prisma.listingDeveloperVerification.findMany({
      where: { listingId, listing: NOT_DELETED },
      include: MOBILE_REPORT_VERIFICATIONS_INCLUDE,
      orderBy: VERIFICATION_ORDER,
    })
  }

  async handheldVerificationsBy(developerId: string, page: { skip: number; take: number }) {
    const where = { verifiedBy: developerId, listing: NOT_DELETED }
    const [verifications, total] = await Promise.all([
      this.prisma.listingDeveloperVerification.findMany({
        where,
        include: MOBILE_DEVELOPER_VERIFICATIONS_INCLUDE,
        orderBy: VERIFICATION_ORDER,
        skip: page.skip,
        take: page.take,
      }),
      this.prisma.listingDeveloperVerification.count({ where }),
    ])
    return { verifications, total }
  }

  create(target: VerificationTarget, notes: string | null): Promise<DeveloperVerification> {
    return this.executeWrite(async () => {
      if (target.reportType === 'handheld') {
        const record = await this.prisma.listingDeveloperVerification.create({
          data: { listingId: target.reportId, verifiedBy: target.developerId, notes },
          select: HANDHELD_VERIFICATION_SELECT,
        })
        return fromHandheld(record)
      }
      const record = await this.prisma.pcListingDeveloperVerification.create({
        data: { pcListingId: target.reportId, verifiedBy: target.developerId, notes },
        select: PC_VERIFICATION_SELECT,
      })
      return fromPc(record)
    }, target.reportType)
  }

  delete(reportType: ListingType, verificationId: string): Promise<void> {
    return this.executeWrite(async () => {
      if (reportType === 'handheld') {
        await this.prisma.listingDeveloperVerification.delete({ where: { id: verificationId } })
        return
      }
      await this.prisma.pcListingDeveloperVerification.delete({ where: { id: verificationId } })
    }, reportType)
  }

  async trustHistory(authorId: string, target: VerificationTarget) {
    return this.prisma.trustActionLog.findMany({
      where: verificationTrustWhere(authorId, target),
      select: { action: true, weight: true },
    })
  }

  appendTrust(entry: Prisma.TrustActionLogCreateManyInput) {
    if (this.transactionClient === null) {
      return AppError.internalError('Developer verification trust requires a transaction')
    }
    return new TrustScoreRepository(this.transactionClient).appendAction(entry)
  }

  async recordVerified(target: VerificationTarget): Promise<void> {
    await recordDeveloperVerified(this.requireTransaction(), {
      reportType: target.reportType,
      reportId: target.reportId,
      actorId: target.developerId,
    })
  }

  protected translateWriteError(error: unknown): never {
    if (isPrismaError(error, PRISMA_ERROR_CODES.UNIQUE_CONSTRAINT_VIOLATION)) {
      return ResourceError.verifiedDeveloper.alreadyVerifiedListing()
    }
    if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND)) {
      return ResourceError.verification.notFound()
    }
    throw error
  }
}
