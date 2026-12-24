import { type z } from 'zod'
import {
  canManageDeletedReports,
  isAuthorNotifiedOfDeletion,
  type DeleteActor,
} from '@/features/reports/delete/shared/report-delete.rules'
import { type DeleteReportSchema } from '@/features/reports/delete/shared/report-delete.schemas'
import { refreshReportCaches } from '@/features/reports/server/report-caches'
import { type AuthorDeletionNotice } from '@/features/reports/shared/report-deletion.schemas'
import { ResourceError } from '@/lib/errors'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { AuditAction, type Prisma, ReportDeletionReason } from '@orm'
import {
  assertCanDeleteReport,
  assertCanEraseDeletedReports,
  assertCanManageDeletedReports,
} from './report-delete.policy'
import { ReportDeleteRepository, type ReportTarget } from './report-delete.repository'

type DeletionDetails = Pick<z.output<typeof DeleteReportSchema>, 'reason' | 'note'>

const NO_DETAILS: DeletionDetails = { reason: ReportDeletionReason.OTHER, note: null }

interface TrustTarget extends ReportTarget {
  authorId: string | null
  actorId: string
}

/** Works inside the transaction that deletes or restores the report. */
interface DeletionTrust {
  withdrawForDeletion: (target: TrustTarget) => Promise<void>
  returnForRestore: (target: TrustTarget) => Promise<void>
}

export type DeletionTrustFactory = (tx: Prisma.TransactionClient) => DeletionTrust

class ReportDeleteService {
  constructor(
    private readonly repository: ReportDeleteRepository,
    private readonly trust: DeletionTrustFactory,
  ) {}

  async delete(
    target: ReportTarget,
    actor: DeleteActor,
    details: DeletionDetails = NO_DETAILS,
  ): Promise<{ id: string }> {
    const report = await this.repository.transaction(async (repository, tx) => {
      const current = await repository.findForUpdate(target)
      if (!current || current.deletedAt) return ResourceError.report(target.reportType).notFound()
      assertCanDeleteReport(current, actor)
      const isStaff = canManageDeletedReports(actor.permissions)
      const reason = isStaff ? details.reason : ReportDeletionReason.AUTHOR_REQUEST
      await repository.markDeleted(target, {
        deletedAt: new Date(),
        deletedById: actor.id,
        deletionReason: reason,
        deletionNote: isStaff ? details.note : null,
      })
      await this.trust(tx).withdrawForDeletion({
        ...target,
        authorId: current.authorId,
        actorId: actor.id,
      })
      if (isAuthorNotifiedOfDeletion(current.authorId, actor.id)) {
        await repository.notifyAuthor(target, actor.id, reason)
      }
      await repository.recordAudit(AuditAction.DELETE, current, actor.id, reason)
      return current
    })
    await refreshReportCaches([report])
    return { id: report.id }
  }

  async restore(target: ReportTarget, actor: DeleteActor): Promise<{ id: string }> {
    assertCanManageDeletedReports(actor)
    const report = await this.repository.transaction(async (repository, tx) => {
      const current = await repository.findForUpdate(target)
      if (!current?.deletedAt) return ResourceError.report(target.reportType).notDeleted()
      await repository.clearDeletion(target)
      await this.trust(tx).returnForRestore({
        ...target,
        authorId: current.authorId,
        actorId: actor.id,
      })
      if (current.authorId) await repository.withdrawAuthorNotice(target, current.authorId)
      await repository.recordAudit(AuditAction.RESTORE, current, actor.id, null)
      return current
    })
    await refreshReportCaches([report])
    return { id: report.id }
  }

  async erase(target: ReportTarget, actor: DeleteActor): Promise<{ id: string }> {
    assertCanEraseDeletedReports(actor)
    await this.repository.transaction(async (repository) => {
      const current = await repository.findForUpdate(target)
      if (!current?.deletedAt) return ResourceError.report(target.reportType).notDeleted()
      await repository.erase(target)
      await repository.recordAudit(AuditAction.ERASE, current, actor.id, null)
    })
    return { id: target.reportId }
  }

  /** Null unless the viewer wrote the report and it is deleted. */
  async noticeForAuthor(
    target: ReportTarget,
    viewerId: string | null | undefined,
  ): Promise<AuthorDeletionNotice | null> {
    if (!viewerId) return null
    const report = await this.repository.findDeletion(target)
    if (!report?.deletedAt || !report.deletionReason || report.authorId !== viewerId) return null
    return { deletedAt: report.deletedAt, reason: report.deletionReason }
  }
}

export function createReportDeleteService(
  prisma: PrismaRepositoryClient,
  trust: DeletionTrustFactory,
) {
  return new ReportDeleteService(new ReportDeleteRepository(prisma), trust)
}
