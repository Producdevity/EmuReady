import { createReportAdminEditService } from '@/features/reports/approval/server/report-admin-edit.service'
import { createReportApprovalService } from '@/features/reports/approval/server/report-approval.service'
import { ReportReviewRepository } from '@/features/reports/approval/server/report-review.repository'
import { createReportReviewService } from '@/features/reports/approval/server/report-review.service'
import { cachedReportStats } from '@/features/reports/approval/server/report-stats'
import {
  ReportApprovalResultSchema,
  BulkApprovalResultSchema,
  BulkRejectionResultSchema,
} from '@/features/reports/approval/shared/report-approval.schemas'
import {
  AdminPcReportEditSchema,
  AdminPcReportsPageSchema,
  AutoRejectPreviewSchema,
  AutoRejectResultSchema,
  PendingPcReportsPageSchema,
  ProcessedPcReportsPageSchema,
  ReportStatsSchema,
} from '@/features/reports/approval/shared/report-review.schemas'
import { ReportConfigFileSchema } from '@/features/reports/config/shared/report-config.schemas'
import { assertCanManageDeletedReports } from '@/features/reports/delete/server/report-delete.policy'
import { ResourceError } from '@/lib/errors'
import {
  ApprovePcListingSchema,
  BulkApprovePcListingsSchema,
  BulkRejectPcListingsSchema,
  GetAllPcListingsAdminSchema,
  GetPcListingByIdSchema,
  RejectPcListingSchema,
  GetPcListingForAdminEditSchema,
  GetPendingPcListingsSchema,
  GetProcessedPcSchema,
  OverridePcApprovalStatusSchema,
  ResetPcListingToPendingSchema,
  UpdatePcListingAdminSchema,
} from '@/schemas/pcListing'
import { reportConfigs } from '@/server/api/reports-composition'
import {
  adminProcedure,
  createTRPCRouter,
  developerProcedure,
  moderatorProcedure,
  permissionProcedure,
  protectedProcedure,
  superAdminProcedure,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus } from '@orm'

export const adminRouter = createTRPCRouter({
  getPending: developerProcedure
    .input(GetPendingPcListingsSchema)
    .output(PendingPcReportsPageSchema)
    .query(({ ctx, input }) =>
      createReportReviewService(ctx.prisma).pendingPc(input, ctx.session.user),
    ),

  approve: protectedProcedure
    .input(ApprovePcListingSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      createReportApprovalService(ctx.prisma).changeStatus({
        reportId: input.pcListingId,
        reportType: 'pc',
        newStatus: ApprovalStatus.APPROVED,
        intent: 'review',
        actor: ctx.session.user,
      }),
    ),

  reject: protectedProcedure
    .input(RejectPcListingSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      createReportApprovalService(ctx.prisma).changeStatus({
        reportId: input.pcListingId,
        reportType: 'pc',
        newStatus: ApprovalStatus.REJECTED,
        intent: 'review',
        actor: ctx.session.user,
        notes: input.notes,
      }),
    ),

  resetToPending: moderatorProcedure
    .input(ResetPcListingToPendingSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      createReportApprovalService(ctx.prisma).changeStatus({
        reportId: input.pcListingId,
        reportType: 'pc',
        newStatus: ApprovalStatus.PENDING,
        intent: 'reset',
        actor: ctx.session.user,
      }),
    ),

  getProcessed: superAdminProcedure
    .input(GetProcessedPcSchema)
    .output(ProcessedPcReportsPageSchema)
    .query(({ ctx, input }) => new ReportReviewRepository(ctx.prisma).processedPc(input)),

  overrideStatus: superAdminProcedure
    .input(OverridePcApprovalStatusSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      createReportApprovalService(ctx.prisma).changeStatus({
        reportId: input.pcListingId,
        reportType: 'pc',
        newStatus: input.newStatus,
        intent: 'override',
        actor: ctx.session.user,
        notes: input.overrideNotes,
      }),
    ),

  bulkApprove: protectedProcedure
    .input(BulkApprovePcListingsSchema)
    .output(BulkApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      createReportApprovalService(ctx.prisma).bulkApprove({
        reportIds: input.pcListingIds,
        reportType: 'pc',
        actor: ctx.session.user,
      }),
    ),

  bulkReject: protectedProcedure
    .input(BulkRejectPcListingsSchema)
    .output(BulkRejectionResultSchema)
    .mutation(({ ctx, input }) =>
      createReportApprovalService(ctx.prisma).bulkReject({
        reportIds: input.pcListingIds,
        reportType: 'pc',
        actor: ctx.session.user,
        notes: input.notes,
      }),
    ),

  autoRejectRiskyPreview: adminProcedure
    .output(AutoRejectPreviewSchema)
    .query(({ ctx }) => createReportReviewService(ctx.prisma).autoRejectPreview('pc')),

  autoRejectRisky: adminProcedure
    .output(AutoRejectResultSchema)
    .mutation(({ ctx }) =>
      createReportReviewService(ctx.prisma).autoReject('pc', ctx.session.user),
    ),

  get: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(GetAllPcListingsAdminSchema)
    .output(AdminPcReportsPageSchema)
    .query(({ ctx, input }) => {
      if (input.deletedOnly) assertCanManageDeletedReports(ctx.session.user)
      return new ReportReviewRepository(ctx.prisma).adminPcPage(input)
    }),

  getConfig: protectedProcedure
    .input(GetPcListingByIdSchema)
    .output(ReportConfigFileSchema)
    .query(({ ctx, input }) =>
      reportConfigs(ctx.prisma, 'pc').configFile(input.id, ctx.session.user),
    ),

  getForEdit: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(GetPcListingForAdminEditSchema)
    .output(AdminPcReportEditSchema)
    .query(async ({ ctx, input }) => {
      const pcListing = await new ReportReviewRepository(ctx.prisma).adminPcEditForm(input.id)
      return pcListing ?? ResourceError.report('pc').notFound()
    }),

  updateListing: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(UpdatePcListingAdminSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      createReportAdminEditService(ctx.prisma).updatePc(input, ctx.session.user),
    ),

  stats: viewStatisticsProcedure
    .output(ReportStatsSchema)
    .query(({ ctx }) => cachedReportStats(new ReportReviewRepository(ctx.prisma), 'pc')),
})
