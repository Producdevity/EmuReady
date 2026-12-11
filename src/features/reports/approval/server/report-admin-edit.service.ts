import { type z } from 'zod'
import { AppError, ResourceError } from '@/lib/errors'
import { type UpdateListingAdminSchema } from '@/schemas/listing'
import { type UpdatePcListingAdminSchema } from '@/schemas/pcListing'
import { invalidateListingsSeo, invalidatePcListingsSeo } from '@/server/cache/invalidation'
import {
  invalidateCatalogCompatibilityCacheForDevice,
  listingStatsCache,
} from '@/server/utils/cache/instances'
import { getAnsweredCustomFields } from '@/utils/custom-fields'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { hasRolePermission } from '@/utils/permissions'
import { ApprovalStatus, Role } from '@orm'
import { ApprovalTrustService } from './approval-trust.service'
import { type ApprovalActor } from './report-approval.policy'
import { type ReportApprovalRepository } from './report-approval.repository'

type ApprovalRecord = NonNullable<Awaited<ReturnType<ReportApprovalRepository['find']>>>

async function invalidateEditedReport(
  previous: ApprovalRecord,
  updated: ApprovalRecord,
): Promise<void> {
  const reports = [previous, updated]
  if (updated.reportType === 'handheld') {
    listingStatsCache.delete('listing-stats')
    const handheld = reports.filter((report) => report.reportType === 'handheld')
    for (const deviceId of new Set(handheld.map((report) => report.deviceId))) {
      invalidateCatalogCompatibilityCacheForDevice(deviceId)
    }
    const publicReports = handheld.filter((report) => report.status === ApprovalStatus.APPROVED)
    if (publicReports.length > 0) await invalidateListingsSeo(publicReports)
  } else {
    listingStatsCache.delete('pc-listing-stats')
    const publicReports = reports
      .filter((report) => report.reportType === 'pc')
      .filter((report) => report.status === ApprovalStatus.APPROVED)
    if (publicReports.length > 0) await invalidatePcListingsSeo(publicReports)
  }
}

type EditedReport = Parameters<ReportApprovalRepository['find']>[0] &
  Pick<z.output<typeof UpdateListingAdminSchema>, 'status' | 'emulatorId' | 'customFieldValues'>

/**
 * Reports can be older than a required setting. Asking for every required answer would make a
 * moderator invent one to correct something else.
 */
async function refuseRemovedRequiredAnswers(
  repository: ReportApprovalRepository,
  report: EditedReport,
) {
  if (!report.customFieldValues) return

  const answeredIds = new Set(
    getAnsweredCustomFields(report.customFieldValues).map((item) => item.customFieldDefinitionId),
  )
  const saved = await repository.requiredAnswers(report, report.emulatorId)
  const removed = getAnsweredCustomFields(saved).find(
    (answer) => !answeredIds.has(answer.customFieldDefinitionId),
  )
  if (removed) return AppError.missingRequiredField(removed.customFieldDefinition.label)
}

export class ReportAdminEditService {
  constructor(private readonly repository: ReportApprovalRepository) {}

  async updateHandheld(input: z.output<typeof UpdateListingAdminSchema>, actor: ApprovalActor) {
    if (!hasRolePermission(actor.role, Role.MODERATOR))
      return ResourceError.listing.requiresModeratorToUpdate()
    return this.updateReport(
      { ...input, reportId: input.id, reportType: 'handheld' },
      actor,
      (repository, previous) => repository.updateHandheld(input, actor.id, previous.status),
    )
  }

  async updatePc(input: z.output<typeof UpdatePcListingAdminSchema>, actor: ApprovalActor) {
    if (!hasPermission(actor.permissions, PERMISSIONS.APPROVE_LISTINGS))
      return AppError.insufficientPermissions([PERMISSIONS.APPROVE_LISTINGS])
    return this.updateReport(
      { ...input, reportId: input.id, reportType: 'pc' },
      actor,
      (repository, previous) => repository.updatePc(input, actor.id, previous.status),
    )
  }

  private async updateReport(
    target: EditedReport,
    actor: ApprovalActor,
    persist: (
      repository: ReportApprovalRepository,
      previous: ApprovalRecord,
    ) => Promise<ApprovalRecord>,
  ) {
    const result = await this.repository.transaction(async (repository, trust) => {
      const previous = await repository.find(target)
      const errors =
        target.reportType === 'handheld' ? ResourceError.listing : ResourceError.pcListing
      if (!previous) return errors.notFound()
      if (
        previous.status !== ApprovalStatus.APPROVED &&
        target.status === ApprovalStatus.APPROVED
      ) {
        const ban = previous.author?.userBans.find(
          (entry) => !entry.expiresAt || entry.expiresAt > new Date(),
        )
        if (ban) return errors.cannotApproveBannedUser(ban.reason)
      }
      await refuseRemovedRequiredAnswers(repository, target)
      const updated = await persist(repository, previous)
      await new ApprovalTrustService(trust).reconcile({
        reportId: target.reportId,
        reportType: target.reportType,
        authorId: previous.authorId,
        actorId: actor.id,
        previousStatus: previous.status,
        newStatus: updated.status,
        reason: 'Report updated by moderator',
      })
      if (previous.status !== updated.status) {
        await repository.recordDecision({
          reportType: target.reportType,
          reportId: target.reportId,
          actorId: actor.id,
          status: updated.status,
          reason: updated.processedNotes,
        })
      }
      return { previous, updated }
    })
    await invalidateEditedReport(result.previous, result.updated)
    return {
      id: result.updated.id,
      status: result.updated.status,
      processedAt: result.updated.processedAt,
    }
  }
}
