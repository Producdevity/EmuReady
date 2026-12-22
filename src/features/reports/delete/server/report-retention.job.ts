import { retentionCutoff } from '@/features/reports/shared/report-retention'
import { logger } from '@/lib/logger'
import { type ListingType } from '@/schemas/common'
import { ms } from '@/utils/time'
import { AuditAction } from '@orm'
import { type PrismaClient } from '@orm/client'
import { ReportDeleteRepository, type ReportTarget } from './report-delete.repository'

const RUN_INTERVAL_MS = ms.hours(1)
const BATCH_SIZE = 100
const REPORT_TYPES: readonly ListingType[] = ['handheld', 'pc']

declare global {
  var reportRetentionTimer: ReturnType<typeof setInterval> | undefined
}

/** Erases reports whose retention has passed. Returns how many were erased. */
export async function eraseExpiredReports(
  repository: ReportDeleteRepository,
  now: Date,
): Promise<number> {
  const cutoff = retentionCutoff(now)
  let erased = 0
  for (const reportType of REPORT_TYPES) {
    let afterId: string | undefined
    for (;;) {
      const reportIds = await repository.deletedBefore(reportType, cutoff, {
        afterId,
        take: BATCH_SIZE,
      })
      for (const reportId of reportIds) {
        if (await eraseExpired(repository, { reportType, reportId }, cutoff)) erased += 1
      }
      if (reportIds.length < BATCH_SIZE) break
      afterId = reportIds.at(-1)
    }
  }
  return erased
}

async function eraseExpired(
  repository: ReportDeleteRepository,
  target: ReportTarget,
  cutoff: Date,
): Promise<boolean> {
  try {
    return await repository.transaction(async (transaction) => {
      const report = await transaction.findForUpdate(target)
      if (!report?.deletedAt || report.deletedAt >= cutoff) return false
      await transaction.erase(target)
      await transaction.recordAudit(AuditAction.ERASE, report, undefined, null)
      return true
    })
  } catch (error) {
    logger.error('[ReportRetention] Failed to erase an expired report', error, { ...target })
    return false
  }
}

export function startReportRetention(prisma: PrismaClient): void {
  if (globalThis.reportRetentionTimer) return
  const repository = new ReportDeleteRepository(prisma)
  globalThis.reportRetentionTimer = setInterval(() => {
    eraseExpiredReports(repository, new Date()).catch((error: unknown) =>
      logger.error('[ReportRetention] Failed to erase expired reports', error),
    )
  }, RUN_INTERVAL_MS)
  globalThis.reportRetentionTimer.unref()
}
