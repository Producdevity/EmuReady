import { createCpuService } from '@/features/hardware/cpu/server/cpu.service'
import {
  MobilePcListingCpuResponseSchema,
  MobilePcListingCpusSchema,
} from '@/features/hardware/cpu/shared/cpu.schemas'
import { createGpuService } from '@/features/hardware/gpu/server/gpu.service'
import {
  MobilePcListingGpuResponseSchema,
  MobilePcListingGpusSchema,
} from '@/features/hardware/gpu/shared/gpu.schemas'
import { createReportCreateService } from '@/features/reports/create/server/report-create.service'
import { createReportDeleteService } from '@/features/reports/delete/server/report-delete.service'
import { createReportEditService } from '@/features/reports/edit/server/report-edit.service'
import { createGameReportsService } from '@/features/reports/game-reports/server/game-reports.service'
import {
  GetGameReportsPageSchema,
  PcGameReportsPageSchema,
} from '@/features/reports/game-reports/shared/game-reports.schemas'
import { createPcReportVotesService } from '@/features/reports/pc-reports/server/pc-report-votes.service'
import { createPcReportsService } from '@/features/reports/pc-reports/server/pc-reports.service'
import {
  CreateMobilePcReportCommentSchema,
  GetMobilePcReportCommentsSchema,
  GetMobilePcReportsSchema,
  MobilePcReportCommentChangeSchema,
  MobilePcReportCommentThreadSchema,
  MobilePcReportDetailSchema,
  MobilePcReportsPageSchema,
  MobilePcReportVoteResultSchema,
  PcReportCommentVoteResultSchema,
} from '@/features/reports/pc-reports/shared/pc-reports.schemas'
import { DeletedReportSchema, ReportIdSchema } from '@/features/reports/shared/report.schemas'
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import {
  CreatePcListingSchema,
  DeleteCommentSchema,
  MobileDeletedCommentSchema,
  UpdateCommentSchema,
  UpdatePcListingSchema,
  VoteCommentSchema,
} from '@/schemas/mobile'
import { GetPcListingByIdSchema, VotePcListingSchema } from '@/schemas/pcListing'
import {
  createMobileTRPCRouter,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from '@/server/api/mobileContext'
import { ReportCommentService } from '@/server/services/report-comment.service'

export const mobilePcListingsRouter = createMobileTRPCRouter({
  /**
   * Get a single PC listing by ID (mobile)
   * Matches web visibility rules and returns materialized stats + userVote
   */
  byId: mobilePublicProcedure
    .input(GetPcListingByIdSchema)
    .output(MobilePcReportDetailSchema)
    .query(({ ctx, input }) =>
      createPcReportsService(ctx.prisma).detail(input.id, {
        id: ctx.viewerId,
        role: ctx.session?.user?.role,
      }),
    ),
  /**
   * Get approved PC reports, newest first, with optional filters.
   */
  get: mobilePublicProcedure
    .input(GetMobilePcReportsSchema)
    .output(MobilePcReportsPageSchema)
    .query(({ ctx, input }) =>
      createPcReportsService(ctx.prisma).page(input, {
        id: ctx.viewerId,
        role: ctx.session?.user?.role,
        showNsfw: ctx.session?.user?.showNsfw,
      }),
    ),

  /**
   * Get a page of a game's PC reports, newest first. Pass the returned nextCursor to read the next
   * page.
   */
  byGamePaged: mobilePublicProcedure
    .input(GetGameReportsPageSchema)
    .output(PcGameReportsPageSchema)
    .query(({ ctx, input }) => createGameReportsService(ctx.prisma).pcPage(input, ctx.viewerId)),

  /**
   * Vote on a PC report. Repeating the current vote removes it.
   */
  vote: mobileProtectedProcedure
    .input(VotePcListingSchema)
    .output(MobilePcReportVoteResultSchema)
    .mutation(async ({ ctx, input }) => {
      const outcome = await createPcReportVotesService(
        ctx.prisma,
        createUserBlockService(ctx.prisma),
      ).voteOnReport(input, ctx.session.user.id)
      return { userVote: outcome.userVote }
    }),

  /**
   * Get every visible comment of a PC report, oldest first, with parentId for nesting replies.
   */
  comments: mobilePublicProcedure
    .input(GetMobilePcReportCommentsSchema)
    .output(MobilePcReportCommentThreadSchema)
    .query(({ ctx, input }) =>
      createPcReportsService(ctx.prisma).commentThread(input.pcListingId, {
        id: ctx.viewerId,
        role: ctx.session?.user?.role,
      }),
    ),

  createComment: mobileProtectedProcedure
    .input(CreateMobilePcReportCommentSchema)
    .output(MobilePcReportCommentChangeSchema)
    .mutation(({ ctx, input }) =>
      new ReportCommentService(ctx.prisma).createPc({
        reportId: input.pcListingId,
        content: input.content,
        userId: ctx.session.user.id,
        parentId: input.parentId,
        challengeMode: 'block',
        headers: ctx.headers,
      }),
    ),

  updateComment: mobileProtectedProcedure
    .input(UpdateCommentSchema)
    .output(MobilePcReportCommentChangeSchema)
    .mutation(({ ctx, input }) =>
      new ReportCommentService(ctx.prisma).editPc({ ...input, actor: ctx.session.user }),
    ),

  deleteComment: mobileProtectedProcedure
    .input(DeleteCommentSchema)
    .output(MobileDeletedCommentSchema)
    .mutation(({ ctx, input }) =>
      new ReportCommentService(ctx.prisma).deletePc({ ...input, actor: ctx.session.user }),
    ),

  /**
   * Vote on a PC report comment. Repeating the current vote, or voting null, removes it.
   */
  voteComment: mobileProtectedProcedure
    .input(VoteCommentSchema)
    .output(PcReportCommentVoteResultSchema)
    .mutation(({ ctx, input }) =>
      createPcReportVotesService(ctx.prisma, createUserBlockService(ctx.prisma)).voteOnComment(
        input,
        ctx.session.user.id,
      ),
    ),

  /**
   * Create a PC report and return it as byId does.
   */
  create: mobileProtectedProcedure
    .input(CreatePcListingSchema)
    .output(MobilePcReportDetailSchema)
    .mutation(async ({ ctx, input }) => {
      const user = ctx.session.user
      const created = await createReportCreateService(ctx.prisma).create({
        reportType: 'pc',
        author: user,
        report: input,
      })
      return createPcReportsService(ctx.prisma).detail(created.id, { id: user.id, role: user.role })
    }),

  /**
   * Delete a PC report. Authors can delete their report only while it waits for review.
   */
  delete: mobileProtectedProcedure
    .input(ReportIdSchema)
    .output(DeletedReportSchema)
    .mutation(({ ctx, input }) =>
      createReportDeleteService(ctx.prisma).delete(
        { reportType: 'pc', reportId: input.id },
        ctx.session.user,
      ),
    ),

  /**
   * Change the performance, memory, operating system, notes and custom fields of a PC report. The
   * game, CPU, GPU and emulator are fixed once a report exists; a request that contains them is
   * refused.
   */
  update: mobileProtectedProcedure
    .input(UpdatePcListingSchema)
    .output(MobilePcReportDetailSchema)
    .mutation(async ({ ctx, input }) => {
      const user = ctx.session.user
      await createReportEditService(ctx.prisma).updatePc(input, user)
      return createPcReportsService(ctx.prisma).detail(input.id, { id: user.id, role: user.role })
    }),

  /**
   * Get CPUs for PC compatibility report filters.
   */
  cpus: mobilePublicProcedure
    .input(MobilePcListingCpusSchema)
    .output(MobilePcListingCpuResponseSchema)
    .query(async ({ ctx, input }) =>
      createCpuService(ctx.prisma).pcListingMobileCpuCompatibility(input),
    ),

  /**
   * Get GPUs for PC compatibility report filters.
   */
  gpus: mobilePublicProcedure
    .input(MobilePcListingGpusSchema)
    .output(MobilePcListingGpuResponseSchema)
    .query(async ({ ctx, input }) =>
      createGpuService(ctx.prisma).pcListingMobileGpuCompatibility(input),
    ),
})
