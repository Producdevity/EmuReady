import { createReportAdminEditService } from '@/features/reports/approval/server/report-admin-edit.service'
import { ReportReviewRepository } from '@/features/reports/approval/server/report-review.repository'
import { createReportReviewService } from '@/features/reports/approval/server/report-review.service'
import { UpdateHandheldReportAdminSchema } from '@/features/reports/approval/shared/report-admin-edit.schemas'
import { ReportApprovalResultSchema } from '@/features/reports/approval/shared/report-approval.schemas'
import {
  GetAdminHandheldReportsSchema,
  GetPendingHandheldReportsSchema,
  GetProcessedHandheldReportsSchema,
} from '@/features/reports/approval/shared/report-review-query.schemas'
import {
  AdminHandheldReportEditSchema,
  AdminHandheldReportsPageSchema,
  PendingHandheldReportsPageSchema,
  ProcessedHandheldReportsPageSchema,
} from '@/features/reports/approval/shared/report-review.schemas'
import { assertCanManageDeletedReports } from '@/features/reports/delete/server/report-delete.policy'
import { ReportIdSchema } from '@/features/reports/shared/report.schemas'
import { ResourceError } from '@/lib/errors'
import { reportAdminProcedures } from '@/server/api/routers/reports/admin-procedures'
import {
  createTRPCRouter,
  developerProcedure,
  permissionProcedure,
  superAdminProcedure,
} from '@/server/api/trpc'
import { PERMISSIONS } from '@/utils/permission-system'

export const adminRouter = createTRPCRouter({
  ...reportAdminProcedures('handheld'),

  getPending: developerProcedure
    .input(GetPendingHandheldReportsSchema)
    .output(PendingHandheldReportsPageSchema)
    .query(({ ctx, input }) =>
      createReportReviewService(ctx.prisma).pendingHandheld(input, ctx.session.user),
    ),

  getProcessed: superAdminProcedure
    .input(GetProcessedHandheldReportsSchema)
    .output(ProcessedHandheldReportsPageSchema)
    .query(({ ctx, input }) => new ReportReviewRepository(ctx.prisma).processedHandheld(input)),

  getAll: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(GetAdminHandheldReportsSchema)
    .output(AdminHandheldReportsPageSchema)
    .query(({ ctx, input }) => {
      if (input.deletedOnly) assertCanManageDeletedReports(ctx.session.user)
      return new ReportReviewRepository(ctx.prisma).adminHandheldPage(input)
    }),

  getForEdit: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(ReportIdSchema)
    .output(AdminHandheldReportEditSchema)
    .query(async ({ ctx, input }) => {
      const report = await new ReportReviewRepository(ctx.prisma).adminHandheldEditForm(input.id)
      return report ?? ResourceError.report('handheld').notFound()
    }),

  updateAdmin: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(UpdateHandheldReportAdminSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      createReportAdminEditService(ctx.prisma).updateHandheld(input, ctx.session.user),
    ),
})
