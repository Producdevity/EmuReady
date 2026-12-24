import { createReportAdminEditService } from '@/features/reports/approval/server/report-admin-edit.service'
import { ReportReviewRepository } from '@/features/reports/approval/server/report-review.repository'
import { createReportReviewService } from '@/features/reports/approval/server/report-review.service'
import { UpdatePcReportAdminSchema } from '@/features/reports/approval/shared/report-admin-edit.schemas'
import { ReportApprovalResultSchema } from '@/features/reports/approval/shared/report-approval.schemas'
import {
  GetAdminPcReportsSchema,
  GetPendingPcReportsSchema,
  GetProcessedPcReportsSchema,
} from '@/features/reports/approval/shared/report-review-query.schemas'
import {
  AdminPcReportEditSchema,
  AdminPcReportsPageSchema,
  PendingPcReportsPageSchema,
  ProcessedPcReportsPageSchema,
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
  ...reportAdminProcedures('pc'),

  getPending: developerProcedure
    .input(GetPendingPcReportsSchema)
    .output(PendingPcReportsPageSchema)
    .query(({ ctx, input }) =>
      createReportReviewService(ctx.prisma).pendingPc(input, ctx.session.user),
    ),

  getProcessed: superAdminProcedure
    .input(GetProcessedPcReportsSchema)
    .output(ProcessedPcReportsPageSchema)
    .query(({ ctx, input }) => new ReportReviewRepository(ctx.prisma).processedPc(input)),

  getAll: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(GetAdminPcReportsSchema)
    .output(AdminPcReportsPageSchema)
    .query(({ ctx, input }) => {
      if (input.deletedOnly) assertCanManageDeletedReports(ctx.session.user)
      return new ReportReviewRepository(ctx.prisma).adminPcPage(input)
    }),

  getForEdit: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(ReportIdSchema)
    .output(AdminPcReportEditSchema)
    .query(async ({ ctx, input }) => {
      const report = await new ReportReviewRepository(ctx.prisma).adminPcEditForm(input.id)
      return report ?? ResourceError.report('pc').notFound()
    }),

  updateAdmin: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(UpdatePcReportAdminSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      createReportAdminEditService(ctx.prisma).updatePc(input, ctx.session.user),
    ),
})
