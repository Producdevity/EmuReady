import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { type UpdateListingAdminSchema } from '@/schemas/listing'
import { type UpdatePcListingAdminSchema } from '@/schemas/pcListing'
import { recordReportDecision } from '@/server/notifications/events/report-events'
import { PrismaWriteRepository } from '@/server/persistence/prisma.repository'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { toCustomFieldValueRows } from '@/server/utils/prisma-json'
import { withRetryTransaction } from '@/server/utils/transactions'
import { ANSWER_DEFINITION_SELECT } from '@/server/utils/validate-custom-fields'
import { ApprovalStatus, Prisma } from '@orm'
import { type PrismaClient } from '@orm/client'
import { ApprovalTrustRepository } from './approval-trust.repository'
import {
  HANDHELD_APPROVAL_SELECT,
  PC_APPROVAL_SELECT,
  SAVED_ANSWER_SELECT,
} from './persistence/report-approval.prisma'

interface Target {
  reportId: string
  reportType: ListingType
}

function decisionData(
  status: ApprovalStatus,
  actorId: string,
  processedAt: Date,
  notes: string | null,
) {
  const pending = status === ApprovalStatus.PENDING
  return {
    status,
    processedByUserId: pending ? null : actorId,
    processedAt: pending ? null : processedAt,
    processedNotes: pending ? null : notes,
  }
}

export class ReportApprovalRepository extends PrismaWriteRepository<Target> {
  constructor(
    private readonly owner: PrismaClient,
    private readonly transactionClient: Prisma.TransactionClient | null = null,
  ) {
    super(transactionClient ?? owner)
  }

  transaction<T>(
    operation: (repository: ReportApprovalRepository, trust: ApprovalTrustRepository) => Promise<T>,
  ): Promise<T> {
    if (this.transactionClient !== null) {
      return AppError.internalError('Report approval requires a transaction owner')
    }
    return withRetryTransaction(
      this.owner,
      (tx) =>
        operation(new ReportApprovalRepository(this.owner, tx), new ApprovalTrustRepository(tx)),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    )
  }

  async recordDecision(input: Parameters<typeof recordReportDecision>[1]): Promise<void> {
    await recordReportDecision(this.prisma, input)
  }

  async find(target: Target) {
    if (target.reportType === 'handheld') {
      const record = await this.prisma.listing.findUnique({
        where: { id: target.reportId },
        select: HANDHELD_APPROVAL_SELECT,
      })
      return record ? { ...record, reportType: target.reportType } : null
    }
    const record = await this.prisma.pcListing.findUnique({
      where: { id: target.reportId },
      select: PC_APPROVAL_SELECT,
    })
    return record ? { ...record, reportType: target.reportType } : null
  }

  async pending(reportIds: string[], reportType: ListingType) {
    if (reportType === 'handheld') {
      const records = await this.prisma.listing.findMany({
        where: { id: { in: reportIds }, status: ApprovalStatus.PENDING },
        select: HANDHELD_APPROVAL_SELECT,
        orderBy: { id: 'asc' },
      })
      return records.map((record) => ({ ...record, reportType }))
    }
    const records = await this.prisma.pcListing.findMany({
      where: { id: { in: reportIds }, status: ApprovalStatus.PENDING },
      select: PC_APPROVAL_SELECT,
      orderBy: { id: 'asc' },
    })
    return records.map((record) => ({ ...record, reportType }))
  }

  async isVerifiedDeveloper(userId: string, emulatorId: string): Promise<boolean> {
    const verification = await this.prisma.verifiedDeveloper.findUnique({
      where: { userId_emulatorId: { userId, emulatorId } },
      select: { id: true },
    })
    return verification !== null
  }

  /** The report's answers to settings that its emulator requires. */
  answerDefinitions(emulatorId: string) {
    return this.prisma.customFieldDefinition.findMany({
      where: { emulatorId },
      select: ANSWER_DEFINITION_SELECT,
    })
  }

  savedAnswers(target: Target) {
    return target.reportType === 'handheld'
      ? this.prisma.listingCustomFieldValue.findMany({
          where: { listingId: target.reportId },
          select: SAVED_ANSWER_SELECT,
        })
      : this.prisma.pcListingCustomFieldValue.findMany({
          where: { pcListingId: target.reportId },
          select: SAVED_ANSWER_SELECT,
        })
  }

  setStatus(
    input: Target & {
      status: ApprovalStatus
      actorId: string
      processedAt: Date
      notes: string | null
    },
  ) {
    const data = decisionData(input.status, input.actorId, input.processedAt, input.notes)
    return this.executeWrite(
      () =>
        input.reportType === 'handheld'
          ? this.prisma.listing.update({
              where: { id: input.reportId },
              data,
              select: { id: true, status: true, processedAt: true },
            })
          : this.prisma.pcListing.update({
              where: { id: input.reportId },
              data,
              select: { id: true, status: true, processedAt: true },
            }),
      input,
    )
  }

  updateNotes(target: Target, notes: string | null, actorId: string) {
    return this.executeWrite(
      () =>
        target.reportType === 'handheld'
          ? this.prisma.listing.update({
              where: { id: target.reportId },
              data: { processedNotes: notes, processedByUserId: actorId },
              select: { id: true, status: true, processedAt: true },
            })
          : this.prisma.pcListing.update({
              where: { id: target.reportId },
              data: { processedNotes: notes, processedByUserId: actorId },
              select: { id: true, status: true, processedAt: true },
            }),
      target,
    )
  }

  async updateHandheld(
    input: z.output<typeof UpdateListingAdminSchema>,
    actorId: string,
    previousStatus: ApprovalStatus,
  ) {
    const { id, customFieldValues, ...data } = input
    return this.executeWrite(
      async () => {
        const updated = await this.prisma.listing.update({
          where: { id },
          data: {
            ...data,
            ...(previousStatus === input.status
              ? {}
              : decisionData(input.status, actorId, new Date(), null)),
          },
          select: HANDHELD_APPROVAL_SELECT,
        })
        if (customFieldValues) {
          await this.prisma.listingCustomFieldValue.deleteMany({ where: { listingId: id } })
          await this.prisma.listingCustomFieldValue.createMany({
            data: toCustomFieldValueRows(customFieldValues).map((row) => ({
              listingId: id,
              ...row,
            })),
          })
        }
        return { ...updated, reportType: 'handheld' as const }
      },
      { reportId: id, reportType: 'handheld' },
    )
  }

  async updatePc(
    input: z.output<typeof UpdatePcListingAdminSchema>,
    actorId: string,
    previousStatus: ApprovalStatus,
  ) {
    const { id, customFieldValues, ...data } = input
    return this.executeWrite(
      async () => {
        const updated = await this.prisma.pcListing.update({
          where: { id },
          data: {
            ...data,
            ...(previousStatus === input.status
              ? {}
              : decisionData(input.status, actorId, new Date(), null)),
          },
          select: PC_APPROVAL_SELECT,
        })
        if (customFieldValues) {
          await this.prisma.pcListingCustomFieldValue.deleteMany({ where: { pcListingId: id } })
          await this.prisma.pcListingCustomFieldValue.createMany({
            data: toCustomFieldValueRows(customFieldValues).map((row) => ({
              pcListingId: id,
              ...row,
            })),
          })
        }
        return { ...updated, reportType: 'pc' as const }
      },
      { reportId: id, reportType: 'pc' },
    )
  }

  protected translateWriteError(error: unknown, target: Target): never {
    if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND)) {
      return target.reportType === 'handheld'
        ? ResourceError.listing.notFound()
        : ResourceError.pcListing.notFound()
    }
    throw error
  }
}
