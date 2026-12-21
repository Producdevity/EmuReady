import { lockReport } from '@/features/reports/server/report-lock'
import { type ListingType } from '@/schemas/common'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { logAudit } from '@/server/services/audit.service'
import { AuditAction, AuditEntityType } from '@orm/client'
import {
  HANDHELD_DELETE_TARGET_SELECT,
  PC_DELETE_TARGET_SELECT,
} from './persistence/report-delete.prisma'

export interface ReportTarget {
  reportType: ListingType
  reportId: string
}

export type DeletedReport = NonNullable<
  Awaited<ReturnType<ReportDeleteRepository['findForUpdate']>>
>

export class ReportDeleteRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  transaction<T>(operation: (repository: ReportDeleteRepository) => Promise<T>): Promise<T> {
    return this.inTransaction((tx) => operation(new ReportDeleteRepository(tx)))
  }

  async findForUpdate(target: ReportTarget) {
    await lockReport(this.prisma, target.reportType, target.reportId)
    if (target.reportType === 'handheld') {
      const report = await this.prisma.listing.findUnique({
        where: { id: target.reportId },
        select: HANDHELD_DELETE_TARGET_SELECT,
      })
      return report ? { ...report, reportType: target.reportType } : null
    }
    const report = await this.prisma.pcListing.findUnique({
      where: { id: target.reportId },
      select: PC_DELETE_TARGET_SELECT,
    })
    return report ? { ...report, reportType: target.reportType } : null
  }

  /** Reports are deleted for good, so the audit entry keeps what identified the report. */
  recordDeleted(report: DeletedReport, actorId: string): Promise<void> {
    const { id, reportType, authorId, ...details } = report
    return logAudit(this.prisma, {
      actorId,
      action: AuditAction.DELETE,
      entityType: reportType === 'handheld' ? AuditEntityType.LISTING : AuditEntityType.PC_LISTING,
      entityId: id,
      targetUserId: authorId ?? undefined,
      metadata: details,
    })
  }

  async delete(target: ReportTarget): Promise<void> {
    if (target.reportType === 'handheld') {
      await this.prisma.listing.delete({ where: { id: target.reportId } })
    } else {
      await this.prisma.pcListing.delete({ where: { id: target.reportId } })
    }
  }
}
