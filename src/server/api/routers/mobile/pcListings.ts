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
import {
  GetPcFilterCountsSchema,
  PcFilterCountsSchema,
} from '@/features/reports/browse/shared/filter-counts.schemas'
import {
  CommentVoteResultSchema,
  CreatePcCommentSchema,
  DeletedCommentSchema,
  EditReportCommentSchema,
  PcReportCommentsSchema,
  ReportCommentIdSchema,
  VoteReportCommentSchema,
} from '@/features/reports/comments/shared/report-comment.schemas'
import { createReportCreateService } from '@/features/reports/create/server/report-create.service'
import { createReportEditService } from '@/features/reports/edit/server/report-edit.service'
import {
  GetGameReportsPageSchema,
  PcGameReportsPageSchema,
} from '@/features/reports/game-reports/shared/game-reports.schemas'
import { createOwnReportsService } from '@/features/reports/history/server/own-reports.service'
import {
  GetOwnReportsSchema,
  OwnPcReportsPageSchema,
} from '@/features/reports/history/shared/history.schemas'
import {
  GetMobilePcReportsSchema,
  MobilePcReportCommentChangeSchema,
  MobilePcReportCommentThreadSchema,
  MobilePcReportsPageSchema,
} from '@/features/reports/list/shared/pc-reports.schemas'
import { PcReportDetailSchema } from '@/features/reports/list/shared/report-list.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { DeletedReportSchema, ReportIdSchema } from '@/features/reports/shared/report.schemas'
import {
  ReportVoteResultSchema,
  VotePcReportSchema,
} from '@/features/reports/votes/shared/report-vote.schemas'
import { CreatePcListingSchema, UpdatePcListingSchema } from '@/schemas/mobile'
import {
  createMobileTRPCRouter,
  mobileCreateListingProcedure,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from '@/server/api/mobileContext'
import {
  mobileGameReports,
  mobilePcReports,
  pcReportComments,
  reportBrowsing,
  reportDeletion,
  reportDetails,
  reportVotes,
} from '@/server/api/reports-composition'

export const mobilePcListingsRouter = createMobileTRPCRouter({
  /**
   * Get a single PC listing by ID (mobile)
   * Matches web visibility rules and returns materialized stats + userVote
   */
  byId: mobilePublicProcedure
    .input(ReportIdSchema)
    .output(PcReportDetailSchema)
    .query(({ ctx, input }) => reportDetails(ctx.prisma).pc(input.id, reportViewer(ctx.session))),
  /**
   * Get approved PC reports, newest first, with optional filters.
   */
  get: mobilePublicProcedure
    .input(GetMobilePcReportsSchema)
    .output(MobilePcReportsPageSchema)
    .query(({ ctx, input }) => mobilePcReports(ctx.prisma).page(input, reportViewer(ctx.session))),

  /**
   * Get the approved PC reports per rating for every option of the filters of 'get'. The choices of a
   * filter do not narrow its own options. Ratings are no input, because each has its own count.
   */
  filterCounts: mobilePublicProcedure
    .input(GetPcFilterCountsSchema)
    .output(PcFilterCountsSchema)
    .query(({ ctx, input }) =>
      reportBrowsing(ctx.prisma).filterCounts.pc(input, reportViewer(ctx.session)),
    ),

  /**
   * Get a page of a game's PC reports, newest first. Pass the returned nextCursor to read the next
   * page.
   */
  byGamePaged: mobilePublicProcedure
    .input(GetGameReportsPageSchema)
    .output(PcGameReportsPageSchema)
    .query(({ ctx, input }) =>
      mobileGameReports(ctx.prisma).pcPage(input, reportViewer(ctx.session)),
    ),

  /**
   * Get a page of the signed-in user's own PC reports in every status, newest first. Pass the returned
   * nextCursor to read the next page.
   */
  mine: mobileProtectedProcedure
    .input(GetOwnReportsSchema)
    .output(OwnPcReportsPageSchema)
    .query(({ ctx, input }) => createOwnReportsService(ctx.prisma).pc(ctx.session.user.id, input)),

  /**
   * Vote on a PC report. Repeating the current vote removes it.
   */
  vote: mobileProtectedProcedure
    .input(VotePcReportSchema)
    .output(ReportVoteResultSchema)
    .mutation(({ ctx, input }) =>
      reportVotes(ctx.prisma, 'pc').vote(
        { reportId: input.pcListingId, value: input.value },
        ctx.session.user,
      ),
    ),

  /**
   * Get every visible comment of a PC report, oldest first, with parentId for nesting replies.
   */
  comments: mobilePublicProcedure
    .input(PcReportCommentsSchema)
    .output(MobilePcReportCommentThreadSchema)
    .query(({ ctx, input }) =>
      pcReportComments(ctx.prisma).flatThread(input.pcListingId, reportViewer(ctx.session)),
    ),

  createComment: mobileProtectedProcedure
    .input(CreatePcCommentSchema)
    .output(MobilePcReportCommentChangeSchema)
    .mutation(({ ctx, input }) =>
      pcReportComments(ctx.prisma).create({
        reportId: input.pcListingId,
        content: input.content,
        actor: ctx.session.user,
        parentId: input.parentId,
        challengeMode: 'block',
        headers: ctx.headers,
      }),
    ),

  updateComment: mobileProtectedProcedure
    .input(EditReportCommentSchema)
    .output(MobilePcReportCommentChangeSchema)
    .mutation(({ ctx, input }) =>
      pcReportComments(ctx.prisma).edit({ ...input, actor: ctx.session.user }),
    ),

  deleteComment: mobileProtectedProcedure
    .input(ReportCommentIdSchema)
    .output(DeletedCommentSchema)
    .mutation(({ ctx, input }) =>
      pcReportComments(ctx.prisma).delete({ ...input, actor: ctx.session.user }),
    ),

  /**
   * Vote on a PC report comment. Repeating the current vote, or voting null, removes it.
   */
  voteComment: mobileProtectedProcedure
    .input(VoteReportCommentSchema)
    .output(CommentVoteResultSchema)
    .mutation(({ ctx, input }) => pcReportComments(ctx.prisma).vote(input, ctx.session.user)),

  /**
   * Create a PC report and return it as byId does.
   */
  create: mobileCreateListingProcedure
    .input(CreatePcListingSchema)
    .output(PcReportDetailSchema)
    .mutation(async ({ ctx, input }) => {
      const created = await createReportCreateService(ctx.prisma).create({
        reportType: 'pc',
        author: ctx.session.user,
        report: input,
      })
      return reportDetails(ctx.prisma).pc(created.id, reportViewer(ctx.session))
    }),

  /**
   * Delete a PC report. Authors can delete their report only while it waits for review.
   */
  delete: mobileProtectedProcedure
    .input(ReportIdSchema)
    .output(DeletedReportSchema)
    .mutation(({ ctx, input }) =>
      reportDeletion(ctx.prisma).delete({ reportType: 'pc', reportId: input.id }, ctx.session.user),
    ),

  /**
   * Change the performance, memory, operating system, notes and custom fields of a PC report. The
   * game, CPU, GPU and emulator are fixed once a report exists; a request that contains them is
   * refused.
   */
  update: mobileProtectedProcedure
    .input(UpdatePcListingSchema)
    .output(PcReportDetailSchema)
    .mutation(async ({ ctx, input }) => {
      await createReportEditService(ctx.prisma).updatePc(input, ctx.session.user)
      return reportDetails(ctx.prisma).pc(input.id, reportViewer(ctx.session))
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
