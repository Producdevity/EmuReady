import { lockReport } from '@/features/reports/server/report-lock'
import { type ReportWhere } from '@/features/reports/server/report-visibility.policy'
import { type ListingType } from '@/schemas/common'
import { recordReportDeleted } from '@/server/notifications/events/report-events'
import { reportSubjectType } from '@/server/notifications/events/report-subjects'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { logAudit } from '@/server/services/audit.service'
import {
  type AuditAction,
  AuditEntityType,
  NotificationEventStatus,
  NotificationEventType,
  NotificationType,
  Prisma,
  type ReportDeletionReason,
} from '@orm/client'
import {
  DELETION_NOTICE_SELECT,
  HANDHELD_DELETE_TARGET_SELECT,
  PC_DELETE_TARGET_SELECT,
} from './persistence/report-delete.prisma'

export interface ReportTarget {
  reportType: ListingType
  reportId: string
}

export interface NewDeletion {
  deletedAt: Date
  deletedById: string
  deletionReason: ReportDeletionReason
  deletionNote: string | null
}

type DeletionAuditAction = Extract<AuditAction, 'DELETE' | 'RESTORE' | 'ERASE'>

type StoredReport = NonNullable<Awaited<ReturnType<ReportDeleteRepository['findForUpdate']>>>

const NO_DELETION = {
  deletedAt: null,
  deletedById: null,
  deletionReason: null,
  deletionNote: null,
} as const

export class ReportDeleteRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  transaction<T>(
    operation: (repository: ReportDeleteRepository, tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.inTransaction((tx) => operation(new ReportDeleteRepository(tx), tx))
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

  findDeletion(target: ReportTarget) {
    const where = { id: target.reportId }
    return target.reportType === 'handheld'
      ? this.prisma.listing.findUnique({ where, select: DELETION_NOTICE_SELECT })
      : this.prisma.pcListing.findUnique({ where, select: DELETION_NOTICE_SELECT })
  }

  markDeleted(target: ReportTarget, deletion: NewDeletion): Promise<void> {
    return this.writeDeletion(target, deletion)
  }

  clearDeletion(target: ReportTarget): Promise<void> {
    return this.writeDeletion(target, NO_DELETION)
  }

  async erase(target: ReportTarget): Promise<void> {
    if (target.reportType === 'handheld') {
      await this.prisma.listing.delete({ where: { id: target.reportId } })
    } else {
      await this.prisma.pcListing.delete({ where: { id: target.reportId } })
    }
  }

  async deletedBefore(
    reportType: ListingType,
    cutoff: Date,
    page: { afterId?: string; take: number },
  ): Promise<string[]> {
    const query = {
      where: {
        deletedAt: { lt: cutoff },
        ...(page.afterId ? { id: { gt: page.afterId } } : {}),
      } satisfies ReportWhere,
      select: { id: true },
      orderBy: { id: Prisma.SortOrder.asc },
      take: page.take,
    }
    const reports =
      reportType === 'handheld'
        ? await this.prisma.listing.findMany(query)
        : await this.prisma.pcListing.findMany(query)
    return reports.map((report) => report.id)
  }

  notifyAuthor(target: ReportTarget, actorId: string, reason: ReportDeletionReason): Promise<void> {
    return recordReportDeleted(this.requireTransaction(), { ...target, actorId, reason })
  }

  /** Events first: the worker locks its event while it writes the notice. */
  async withdrawAuthorNotice(target: ReportTarget, authorId: string): Promise<void> {
    await this.prisma.notificationEvent.deleteMany({
      where: {
        type: NotificationEventType.LISTING_DELETED,
        status: { in: [NotificationEventStatus.PENDING, NotificationEventStatus.PROCESSING] },
        subjectType: reportSubjectType(target.reportType),
        subjectId: target.reportId,
      },
    })
    await this.prisma.notification.deleteMany({
      where: {
        userId: authorId,
        type: NotificationType.LISTING_DELETED,
        params: { path: ['report', 'id'], equals: target.reportId },
      },
    })
  }

  recordAudit(
    action: DeletionAuditAction,
    report: StoredReport,
    actorId: string | undefined,
    reason: ReportDeletionReason | null,
  ): Promise<void> {
    const { id, reportType, authorId, deletedAt, deletionReason, ...details } = report
    return logAudit(this.prisma, {
      actorId,
      action,
      entityType: reportType === 'handheld' ? AuditEntityType.LISTING : AuditEntityType.PC_LISTING,
      entityId: id,
      targetUserId: authorId ?? undefined,
      metadata: {
        ...details,
        ...(deletedAt ? { deletedAt: deletedAt.toISOString() } : {}),
        reason: reason ?? deletionReason,
      },
    })
  }

  private async writeDeletion(
    target: ReportTarget,
    data: NewDeletion | typeof NO_DELETION,
  ): Promise<void> {
    const query = { where: { id: target.reportId }, data, select: { id: true } }
    if (target.reportType === 'handheld') await this.prisma.listing.update(query)
    else await this.prisma.pcListing.update(query)
  }
}
