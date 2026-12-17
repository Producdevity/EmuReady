import { ReportAdminEditService } from '@/features/reports/approval/server/report-admin-edit.service'
import { ReportApprovalRepository } from '@/features/reports/approval/server/report-approval.repository'
import { ReportApprovalService } from '@/features/reports/approval/server/report-approval.service'
import { ReportReviewRepository } from '@/features/reports/approval/server/report-review.repository'
import { createReportReviewService } from '@/features/reports/approval/server/report-review.service'
import { cachedReportStats } from '@/features/reports/approval/server/report-stats'
import {
  ReportApprovalResultSchema,
  BulkApprovalResultSchema,
  BulkRejectionResultSchema,
} from '@/features/reports/approval/shared/report-approval.schemas'
import {
  AdminHandheldReportEditSchema,
  AdminHandheldReportsPageSchema,
  AutoRejectPreviewSchema,
  AutoRejectResultSchema,
  ModeratorInfoSchema,
  PendingHandheldReportsPageSchema,
  ProcessedHandheldReportsPageSchema,
  ReportStatsSchema,
} from '@/features/reports/approval/shared/report-review.schemas'
import { ReportConfigFileSchema } from '@/features/reports/config/shared/report-config.schemas'
import { ResourceError } from '@/lib/errors'
import {
  ApproveListingSchema,
  RejectListingSchema,
  GetProcessedSchema,
  GetPendingListingsSchema,
  GetListingModeratorInfoSchema,
  OverrideApprovalStatusSchema,
  BulkApproveListingsSchema,
  BulkRejectListingsSchema,
  GetListingForEditSchema,
  UpdateListingAdminSchema,
  GetAllListingsAdminSchema,
  GetListingByIdSchema,
  ResetListingToPendingSchema,
} from '@/schemas/listing'
import {
  createTRPCRouter,
  moderatorProcedure,
  superAdminProcedure,
  adminProcedure,
  developerProcedure,
  viewStatisticsProcedure,
  protectedProcedure,
  permissionProcedure,
} from '@/server/api/trpc'
import { reportConfigs } from '@/server/api/utils/report-reads'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus } from '@orm'

export const adminRouter = createTRPCRouter({
  moderatorInfo: moderatorProcedure
    .input(GetListingModeratorInfoSchema)
    .output(ModeratorInfoSchema)
    .query(async ({ ctx, input }) => {
      const info = await createReportReviewService(ctx.prisma).moderatorInfo(input.type, input.id)
      return info ?? ResourceError.report(input.type).notFound()
    }),

  getPending: developerProcedure
    .input(GetPendingListingsSchema)
    .output(PendingHandheldReportsPageSchema)
    .query(({ ctx, input }) =>
      createReportReviewService(ctx.prisma).pendingHandheld(input, ctx.session.user),
    ),

  approve: protectedProcedure
    .input(ApproveListingSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).changeStatus({
        reportId: input.listingId,
        reportType: 'handheld',
        newStatus: ApprovalStatus.APPROVED,
        intent: 'review',
        actor: ctx.session.user,
      }),
    ),

  reject: protectedProcedure
    .input(RejectListingSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).changeStatus({
        reportId: input.listingId,
        reportType: 'handheld',
        newStatus: ApprovalStatus.REJECTED,
        intent: 'review',
        actor: ctx.session.user,
        notes: input.notes,
      }),
    ),

  resetToPending: moderatorProcedure
    .input(ResetListingToPendingSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).changeStatus({
        reportId: input.listingId,
        reportType: 'handheld',
        newStatus: ApprovalStatus.PENDING,
        intent: 'reset',
        actor: ctx.session.user,
      }),
    ),

  getProcessed: superAdminProcedure
    .input(GetProcessedSchema)
    .output(ProcessedHandheldReportsPageSchema)
    .query(({ ctx, input }) => new ReportReviewRepository(ctx.prisma).processedHandheld(input)),

  overrideStatus: superAdminProcedure
    .input(OverrideApprovalStatusSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).changeStatus({
        reportId: input.listingId,
        reportType: 'handheld',
        newStatus: input.newStatus,
        intent: 'override',
        actor: ctx.session.user,
        notes: input.overrideNotes,
      }),
    ),

  bulkApprove: protectedProcedure
    .input(BulkApproveListingsSchema)
    .output(BulkApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).bulkApprove({
        reportIds: input.listingIds,
        reportType: 'handheld',
        actor: ctx.session.user,
      }),
    ),

  bulkReject: protectedProcedure
    .input(BulkRejectListingsSchema)
    .output(BulkRejectionResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).bulkReject({
        reportIds: input.listingIds,
        reportType: 'handheld',
        actor: ctx.session.user,
        notes: input.notes,
      }),
    ),

  autoRejectRiskyPreview: adminProcedure
    .output(AutoRejectPreviewSchema)
    .query(({ ctx }) => createReportReviewService(ctx.prisma).autoRejectPreview('handheld')),

  autoRejectRisky: adminProcedure
    .output(AutoRejectResultSchema)
    .mutation(({ ctx }) =>
      createReportReviewService(ctx.prisma).autoReject('handheld', ctx.session.user),
    ),

  stats: viewStatisticsProcedure
    .output(ReportStatsSchema)
    .query(({ ctx }) => cachedReportStats(new ReportReviewRepository(ctx.prisma), 'handheld')),

  get: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(GetAllListingsAdminSchema)
    .output(AdminHandheldReportsPageSchema)
    .query(({ ctx, input }) => new ReportReviewRepository(ctx.prisma).adminHandheldPage(input)),

  getForEdit: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(GetListingForEditSchema)
    .output(AdminHandheldReportEditSchema)
    .query(async ({ ctx, input }) => {
      const listing = await new ReportReviewRepository(ctx.prisma).adminHandheldEditForm(input.id)
      return listing ?? ResourceError.listing.notFound()
    }),

  updateListing: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(UpdateListingAdminSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportAdminEditService(new ReportApprovalRepository(ctx.prisma)).updateHandheld(
        input,
        ctx.session.user,
      ),
    ),

  getListingConfig: protectedProcedure
    .input(GetListingByIdSchema)
    .output(ReportConfigFileSchema)
    .query(({ ctx, input }) =>
      reportConfigs(ctx.prisma, 'handheld').configFile(input.id, ctx.session.user),
    ),
})
