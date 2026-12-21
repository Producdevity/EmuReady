import { refreshReportCaches } from '@/features/reports/server/report-caches'
import { ResourceError } from '@/lib/errors'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { assertCanDeleteReport } from './report-delete.policy'
import { ReportDeleteRepository, type ReportTarget } from './report-delete.repository'
import { type DeleteActor } from '../shared/report-delete.rules'

class ReportDeleteService {
  constructor(private readonly repository: ReportDeleteRepository) {}

  async delete(target: ReportTarget, actor: DeleteActor): Promise<{ id: string }> {
    const report = await this.repository.transaction(async (repository) => {
      const current = await repository.findForUpdate(target)
      if (!current) return ResourceError.report(target.reportType).notFound()
      assertCanDeleteReport(current, actor)
      await repository.delete(target)
      await repository.recordDeleted(current, actor.id)
      return current
    })
    await refreshReportCaches([report])
    return { id: report.id }
  }
}

export function createReportDeleteService(prisma: PrismaRepositoryClient) {
  return new ReportDeleteService(new ReportDeleteRepository(prisma))
}
