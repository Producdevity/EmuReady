import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { invalidateListingsSeo, invalidatePcListingsSeo } from '@/server/cache/invalidation'
import { invalidateCatalogCompatibilityCacheForDevice } from '@/server/utils/cache/instances'
import { ApprovalStatus } from '@orm'
import { type PrismaClient } from '@orm/client'
import { EDIT_WINDOW_MINUTES, getReportEditAccess, type EditActor } from './report-edit.policy'
import {
  ReportEditRepository,
  type HandheldEditInput,
  type PcEditInput,
} from './report-edit.repository'

interface EditedReport {
  authorId: string | null
  status: ApprovalStatus
  processedAt: Date | null
  emulatorId: string
}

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
      const current = await repository.findHandheld(input.id)
      if (!current) return ResourceError.listing.notFound()
      await this.assertCanSave(repository, 'handheld', current, input, actor)
      await repository.updateHandheld(input)
      return current
    })
    invalidateCatalogCompatibilityCacheForDevice(report.deviceId)
    if (report.status === ApprovalStatus.APPROVED) await invalidateListingsSeo([report])
    return { id: report.id }
  }

  async updatePc(input: PcEditInput, actor: EditActor): Promise<{ id: string }> {
    const report = await this.repository.transaction(async (repository) => {
      const current = await repository.findPc(input.id)
      if (!current) return ResourceError.pcListing.notFound()
      await this.assertCanSave(repository, 'pc', current, input, actor)
      await repository.updatePc(input)
      return current
    })
    if (report.status === ApprovalStatus.APPROVED) await invalidatePcListingsSeo([report])
    return { id: report.id }
  }

  private access(reportType: ListingType, report: EditedReport | null, actor: EditActor) {
    if (!report) return reportErrors(reportType).notFound()
    const access = getReportEditAccess(report, actor)
    return {
      canEdit: access.canEdit,
      isOwner: access.isOwner,
      status: report.status,
      remainingMinutes: access.canEdit ? access.remainingMinutes : null,
    }
  }

  private async assertCanSave(
    repository: ReportEditRepository,
    reportType: ListingType,
    report: EditedReport,
    input: HandheldEditInput | PcEditInput,
    actor: EditActor,
  ): Promise<void> {
    const access = getReportEditAccess(report, actor)
    if (!access.canEdit) {
      const errors = reportErrors(reportType)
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

function reportErrors(reportType: ListingType) {
  return reportType === 'handheld' ? ResourceError.listing : ResourceError.pcListing
}
