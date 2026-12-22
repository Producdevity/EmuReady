import { createReportApprovalService } from '@/features/reports/approval/server/report-approval.service'
import { ReportReviewRepository } from '@/features/reports/approval/server/report-review.repository'
import { createReportReviewService } from '@/features/reports/approval/server/report-review.service'
import { cachedReportStats } from '@/features/reports/approval/server/report-stats'
import {
  BulkApprovalResultSchema,
  BulkApproveReportsSchema,
  BulkRejectionResultSchema,
  BulkRejectReportsSchema,
  OverrideReportStatusSchema,
  RejectReportSchema,
  ReportApprovalResultSchema,
} from '@/features/reports/approval/shared/report-approval.schemas'
import {
  AutoRejectPreviewSchema,
  AutoRejectResultSchema,
  ModeratorInfoSchema,
  ReportStatsSchema,
} from '@/features/reports/approval/shared/report-review.schemas'
import { ReportConfigFileSchema } from '@/features/reports/config/shared/report-config.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { ReportIdSchema, ReportTargetSchema } from '@/features/reports/shared/report.schemas'
import { ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { reportConfigs } from '@/server/api/reports-composition'
import {
  adminProcedure,
  moderatorProcedure,
  protectedProcedure,
  superAdminProcedure,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { ApprovalStatus } from '@orm'

export function reportAdminProcedures(reportType: ListingType) {
  return {
    moderatorInfo: moderatorProcedure
      .input(ReportIdSchema)
      .output(ModeratorInfoSchema)
      .query(async ({ ctx, input }) => {
        const info = await createReportReviewService(ctx.prisma).moderatorInfo(
          reportType,
          input.id,
          reportViewer(ctx.session),
        )
        return info ?? ResourceError.report(reportType).notFound()
      }),

    approve: protectedProcedure
      .input(ReportTargetSchema)
      .output(ReportApprovalResultSchema)
      .mutation(({ ctx, input }) =>
        createReportApprovalService(ctx.prisma).changeStatus({
          reportId: input.reportId,
          reportType,
          newStatus: ApprovalStatus.APPROVED,
          intent: 'review',
          actor: ctx.session.user,
        }),
      ),

    reject: protectedProcedure
      .input(RejectReportSchema)
      .output(ReportApprovalResultSchema)
      .mutation(({ ctx, input }) =>
        createReportApprovalService(ctx.prisma).changeStatus({
          reportId: input.reportId,
          reportType,
          newStatus: ApprovalStatus.REJECTED,
          intent: 'review',
          actor: ctx.session.user,
          notes: input.notes,
        }),
      ),

    resetToPending: moderatorProcedure
      .input(ReportTargetSchema)
      .output(ReportApprovalResultSchema)
      .mutation(({ ctx, input }) =>
        createReportApprovalService(ctx.prisma).changeStatus({
          reportId: input.reportId,
          reportType,
          newStatus: ApprovalStatus.PENDING,
          intent: 'reset',
          actor: ctx.session.user,
        }),
      ),

    overrideStatus: superAdminProcedure
      .input(OverrideReportStatusSchema)
      .output(ReportApprovalResultSchema)
      .mutation(({ ctx, input }) =>
        createReportApprovalService(ctx.prisma).changeStatus({
          reportId: input.reportId,
          reportType,
          newStatus: input.newStatus,
          intent: 'override',
          actor: ctx.session.user,
          notes: input.overrideNotes,
        }),
      ),

    bulkApprove: protectedProcedure
      .input(BulkApproveReportsSchema)
      .output(BulkApprovalResultSchema)
      .mutation(({ ctx, input }) =>
        createReportApprovalService(ctx.prisma).bulkApprove({
          reportIds: input.reportIds,
          reportType,
          actor: ctx.session.user,
        }),
      ),

    bulkReject: protectedProcedure
      .input(BulkRejectReportsSchema)
      .output(BulkRejectionResultSchema)
      .mutation(({ ctx, input }) =>
        createReportApprovalService(ctx.prisma).bulkReject({
          reportIds: input.reportIds,
          reportType,
          actor: ctx.session.user,
          notes: input.notes,
        }),
      ),

    autoRejectRiskyPreview: adminProcedure
      .output(AutoRejectPreviewSchema)
      .query(({ ctx }) => createReportReviewService(ctx.prisma).autoRejectPreview(reportType)),

    autoRejectRisky: adminProcedure
      .output(AutoRejectResultSchema)
      .mutation(({ ctx }) =>
        createReportReviewService(ctx.prisma).autoReject(reportType, ctx.session.user),
      ),

    stats: viewStatisticsProcedure
      .output(ReportStatsSchema)
      .query(({ ctx }) => cachedReportStats(new ReportReviewRepository(ctx.prisma), reportType)),

    getConfig: protectedProcedure
      .input(ReportIdSchema)
      .output(ReportConfigFileSchema)
      .query(({ ctx, input }) =>
        reportConfigs(ctx.prisma, reportType).configFile(input.id, ctx.session.user),
      ),
  }
}
