import { createReportCreateService } from '@/features/reports/create/server/report-create.service'
import { createReportDeleteService } from '@/features/reports/delete/server/report-delete.service'
import { toPcVerification } from '@/features/reports/developer-verification/server/developer-verification.mappers'
import { createDeveloperVerificationService } from '@/features/reports/developer-verification/server/developer-verification.service'
import {
  PcDeveloperVerificationSchema,
  RemovedPcDeveloperVerificationSchema,
} from '@/features/reports/developer-verification/shared/developer-verification.schemas'
import { createReportEditService } from '@/features/reports/edit/server/report-edit.service'
import {
  PcReportEditFormSchema,
  ReportEditAccessSchema,
  UpdatedReportSchema,
} from '@/features/reports/edit/shared/report-edit.schemas'
import { listViewer } from '@/features/reports/list/server/report-list.service'
import {
  PcReportReviewDetailSchema,
  PcReportsPageSchema,
  PcReportVerificationsSchema,
} from '@/features/reports/list/shared/report-list.schemas'
import {
  DeletedPcPresetSchema,
  PcPresetSchema,
  PcPresetsSchema,
} from '@/features/reports/pc-presets/shared/pc-preset.schemas'
import {
  CreatedReportSchema,
  DeletedReportSchema,
  ReportIdSchema,
} from '@/features/reports/shared/report.schemas'
import {
  ReportVoteResultSchema,
  VotePcReportSchema,
} from '@/features/reports/votes/shared/report-vote.schemas'
import {
  CreatePcListingSchema,
  CreatePcPresetSchema,
  DeletePcPresetSchema,
  GetPcListingByIdSchema,
  GetPcListingForUserEditSchema,
  GetPcListingVerificationsSchema,
  GetPcListingsSchema,
  GetPcPresetsSchema,
  RemovePcListingVerificationSchema,
  UpdatePcListingUserSchema,
  UpdatePcPresetSchema,
  VerifyPcListingAdminSchema,
} from '@/schemas/pcListing'
import {
  createListingProcedure,
  createTRPCRouter,
  developerProcedure,
  protectedProcedure,
  publicProcedure,
} from '@/server/api/trpc'
import { reportDetails, reportLists } from '@/server/api/utils/report-reads'
import { reportVotes } from '@/server/api/utils/report-votes'
import { UserPcPresetsRepository } from '@/server/repositories/user-pc-presets.repository'

export const coreRouter = createTRPCRouter({
  get: publicProcedure
    .input(GetPcListingsSchema)
    .output(PcReportsPageSchema)
    .query(({ ctx, input }) => {
      const { searchTerm, ...filters } = input
      return reportLists(ctx.prisma).pcPage(
        { ...filters, search: searchTerm },
        listViewer(ctx.session),
      )
    }),

  byId: publicProcedure
    .input(GetPcListingByIdSchema)
    .output(PcReportReviewDetailSchema)
    .query(({ ctx, input }) =>
      reportDetails(ctx.prisma).pcForReview(input.id, listViewer(ctx.session)),
    ),

  canEdit: protectedProcedure
    .input(GetPcListingForUserEditSchema)
    .output(ReportEditAccessSchema)
    .query(({ ctx, input }) =>
      createReportEditService(ctx.prisma).pcAccess(input.id, ctx.session.user),
    ),

  getForUserEdit: protectedProcedure
    .input(GetPcListingForUserEditSchema)
    .output(PcReportEditFormSchema)
    .query(({ ctx, input }) =>
      createReportEditService(ctx.prisma).pcEditForm(input.id, ctx.session.user),
    ),

  create: createListingProcedure
    .input(CreatePcListingSchema)
    .output(CreatedReportSchema)
    .mutation(({ ctx, input }) => {
      const { humanVerificationToken, ...report } = input
      return createReportCreateService(ctx.prisma).create(
        { reportType: 'pc', author: ctx.session.user, report },
        { token: humanVerificationToken, headers: ctx.headers },
      )
    }),

  delete: protectedProcedure
    .input(ReportIdSchema)
    .output(DeletedReportSchema)
    .mutation(({ ctx, input }) =>
      createReportDeleteService(ctx.prisma).delete(
        { reportType: 'pc', reportId: input.id },
        ctx.session.user,
      ),
    ),

  update: protectedProcedure
    .input(UpdatePcListingUserSchema)
    .output(UpdatedReportSchema)
    .mutation(({ ctx, input }) =>
      createReportEditService(ctx.prisma).updatePc(input, ctx.session.user),
    ),

  vote: protectedProcedure
    .input(VotePcReportSchema)
    .output(ReportVoteResultSchema)
    .mutation(({ ctx, input }) =>
      reportVotes(ctx.prisma, 'pc').vote(
        { reportId: input.pcListingId, value: input.value },
        ctx.session.user.id,
      ),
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

  verify: developerProcedure
    .input(VerifyPcListingAdminSchema)
    .output(PcDeveloperVerificationSchema)
    .mutation(async ({ ctx, input }) => {
      const verification = await createDeveloperVerificationService(ctx.prisma).verify({
        reportType: 'pc',
        reportId: input.pcListingId,
        actorId: ctx.session.user.id,
        notes: input.notes,
      })
      return toPcVerification(verification)
    }),

  removeVerification: protectedProcedure
    .input(RemovePcListingVerificationSchema)
    .output(RemovedPcDeveloperVerificationSchema)
    .mutation(async ({ ctx, input }) => {
      const verification = await createDeveloperVerificationService(ctx.prisma).unverify({
        reportType: 'pc',
        verificationId: input.verificationId,
        actorId: ctx.session.user.id,
        requestingUserRole: ctx.session.user.role,
      })
      return toPcVerification(verification)
    }),

  getVerifications: publicProcedure
    .input(GetPcListingVerificationsSchema)
    .output(PcReportVerificationsSchema)
    .query(({ ctx, input }) =>
      reportDetails(ctx.prisma).pcVerifications(input.pcListingId, listViewer(ctx.session)),
    ),
})
