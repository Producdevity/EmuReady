import { HumanVerificationFields } from '@/features/human-verification/shared/schema'
import { createReportCreateService } from '@/features/reports/create/server/report-create.service'
import { CreatePcReportSchema } from '@/features/reports/create/shared/report-create.schemas'
import { createReportEditService } from '@/features/reports/edit/server/report-edit.service'
import {
  PcReportEditFormSchema,
  UpdatedReportSchema,
  UpdatePcReportSchema,
} from '@/features/reports/edit/shared/report-edit.schemas'
import { GetPcReportsSchema } from '@/features/reports/list/shared/report-list-query.schemas'
import {
  PcReportReviewDetailSchema,
  PcReportsPageSchema,
} from '@/features/reports/list/shared/report-list.schemas'
import {
  CreatePcPresetSchema,
  DeletedPcPresetSchema,
  DeletePcPresetSchema,
  GetPcPresetsSchema,
  PcPresetSchema,
  PcPresetsSchema,
  UpdatePcPresetSchema,
} from '@/features/reports/pc-presets/shared/pc-preset.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { CreatedReportSchema, ReportIdSchema } from '@/features/reports/shared/report.schemas'
import { reportDetails, reportLists } from '@/server/api/reports-composition'
import { reportCoreProcedures } from '@/server/api/routers/reports/core-procedures'
import {
  createListingProcedure,
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from '@/server/api/trpc'
import { UserPcPresetsRepository } from '@/server/repositories/user-pc-presets.repository'

export const coreRouter = createTRPCRouter({
  ...reportCoreProcedures('pc'),

  get: publicProcedure
    .input(GetPcReportsSchema)
    .output(PcReportsPageSchema)
    .query(({ ctx, input }) => {
      const { searchTerm, ...filters } = input
      return reportLists(ctx.prisma).pcPage(
        { ...filters, search: searchTerm },
        reportViewer(ctx.session),
      )
    }),

  byId: publicProcedure
    .input(ReportIdSchema)
    .output(PcReportReviewDetailSchema)
    .query(({ ctx, input }) =>
      reportDetails(ctx.prisma).pcForReview(input.id, reportViewer(ctx.session)),
    ),

  getForUserEdit: protectedProcedure
    .input(ReportIdSchema)
    .output(PcReportEditFormSchema)
    .query(({ ctx, input }) =>
      createReportEditService(ctx.prisma).pcEditForm(input.id, ctx.session.user),
    ),

  create: createListingProcedure
    .input(CreatePcReportSchema.extend(HumanVerificationFields))
    .output(CreatedReportSchema)
    .mutation(({ ctx, input }) => {
      const { humanVerificationToken, ...report } = input
      return createReportCreateService(ctx.prisma).create(
        { reportType: 'pc', author: ctx.session.user, report },
        { token: humanVerificationToken, headers: ctx.headers },
      )
    }),

  update: protectedProcedure
    .input(UpdatePcReportSchema)
    .output(UpdatedReportSchema)
    .mutation(({ ctx, input }) =>
      createReportEditService(ctx.prisma).updatePc(input, ctx.session.user),
    ),

  presets: {
    get: protectedProcedure
      .input(GetPcPresetsSchema)
      .output(PcPresetsSchema)
      .query(({ ctx, input }) =>
        new UserPcPresetsRepository(ctx.prisma).listByUserId(input.userId ?? ctx.session.user.id, {
          requestingUserId: ctx.session.user.id,
          userRole: ctx.session.user.role,
          limited: true,
        }),
      ),

    create: protectedProcedure
      .input(CreatePcPresetSchema)
      .output(PcPresetSchema)
      .mutation(({ ctx, input }) =>
        new UserPcPresetsRepository(ctx.prisma).create(
          { ...input, userId: ctx.session.user.id },
          { limited: true },
        ),
      ),

    update: protectedProcedure
      .input(UpdatePcPresetSchema)
      .output(PcPresetSchema)
      .mutation(({ ctx, input }) => {
        const { id, ...data } = input
        return new UserPcPresetsRepository(ctx.prisma).update(id, ctx.session.user.id, data, {
          requestingUserRole: ctx.session.user.role,
          limited: true,
        })
      }),

    delete: protectedProcedure
      .input(DeletePcPresetSchema)
      .output(DeletedPcPresetSchema)
      .mutation(async ({ ctx, input }) => {
        await new UserPcPresetsRepository(ctx.prisma).delete(input.id, ctx.session.user.id, {
          requestingUserRole: ctx.session.user.role,
        })
        return { success: true as const }
      }),
  },
})
