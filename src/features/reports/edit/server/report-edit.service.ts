import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { refreshReportCaches } from '@/server/cache/report-caches'
import { type PrismaClient } from '@orm/client'
import { type ReportEditAccess } from '../shared/report-edit.schemas'
import { type ReportEditRecord } from './persistence/report-edit.prisma'
import { EDIT_WINDOW_MINUTES, getReportEditAccess, type EditActor } from './report-edit.policy'
import {
  ReportEditRepository,
  type HandheldEditInput,
  type PcEditInput,
} from './report-edit.repository'

export class ReportEditService {
  constructor(private readonly repository: ReportEditRepository) {}

  async handheldAccess(id: string, actor: EditActor) {
    return this.access('handheld', await this.repository.findHandheld(id), actor)
  }

  async pcAccess(id: string, actor: EditActor) {
    return this.access('pc', await this.repository.findPc(id), actor)
  }

  async updateHandheld(input: HandheldEditInput, actor: EditActor): Promise<{ id: string }> {
    const report = await this.repository.transaction(async (repository) => {
      const current = await repository.findHandheldForUpdate(input.id)
      if (!current) return ResourceError.listing.notFound()
      await this.assertCanSave(repository, 'handheld', current, input, actor)
      await repository.updateHandheld(input)
      return current
    })
    await refreshReportCaches([{ ...report, reportType: 'handheld' }])
    return { id: report.id }
  }

  async updatePc(input: PcEditInput, actor: EditActor): Promise<{ id: string }> {
    const report = await this.repository.transaction(async (repository) => {
      const current = await repository.findPcForUpdate(input.id)
      if (!current) return ResourceError.pcListing.notFound()
      await this.assertCanSave(repository, 'pc', current, input, actor)
      await repository.updatePc(input)
      return current
    })
    await refreshReportCaches([{ ...report, reportType: 'pc' }])
    return { id: report.id }
  }

  private access(
    reportType: ListingType,
    report: ReportEditRecord | null,
    actor: EditActor,
  ): ReportEditAccess {
    return report ? getReportEditAccess(report, actor) : ResourceError.report(reportType).notFound()
  }

  private async assertCanSave(
    repository: ReportEditRepository,
    reportType: ListingType,
    report: ReportEditRecord,
    input: HandheldEditInput | PcEditInput,
    actor: EditActor,
  ): Promise<void> {
    const access = getReportEditAccess(report, actor)
    if (!access.canEdit) {
      const errors = ResourceError.report(reportType)
      switch (access.refusal) {
        case 'not-owner':
          return errors.canOnlyEditOwn()
        case 'rejected':
          return errors.cannotEditRejected()
        case 'window-closed':
          return errors.editTimeExpired(EDIT_WINDOW_MINUTES)
      }
    }
    if (
      input.performanceId !== undefined &&
      !(await repository.performanceExists(input.performanceId))
    ) {
      return ResourceError.performanceScale.notFound()
    }
    if (input.customFieldValues) {
      await repository.validateCustomFields(report.emulatorId, input.customFieldValues)
    }
  }
}

export function createReportEditService(prisma: PrismaClient): ReportEditService {
  return new ReportEditService(new ReportEditRepository(prisma))
}
