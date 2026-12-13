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
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { applyTrustAction } from '@/lib/trust/service'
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
import { invalidatePcListingSeo } from '@/server/cache/invalidation'
import { PcListingsRepository } from '@/server/repositories/pc-listings.repository'
import { ReportCommentService } from '@/server/services/report-comment.service'
import { listingStatsCache } from '@/server/utils/cache'
import { checkSpamContent } from '@/server/utils/spam-check'
import { ApprovalStatus, TrustAction } from '@orm/client'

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
   * Create a new PC listing
   */
  create: mobileProtectedProcedure.input(CreatePcListingSchema).mutation(async ({ ctx, input }) => {
    await checkSpamContent({
      prisma: ctx.prisma,
      userId: ctx.session.user.id,
      content: input.notes ?? '',
      entityType: 'pcListing',
    })

    const repository = new PcListingsRepository(ctx.prisma)
    const created = await repository.create({
      authorId: ctx.session.user.id,
      userRole: ctx.session.user.role,
      gameId: input.gameId,
      cpuId: input.cpuId,
      gpuId: input.gpuId ?? null,
      emulatorId: input.emulatorId,
      performanceId: input.performanceId,
      memorySize: input.memorySize,
      os: input.os,
      osVersion: input.osVersion,
      notes: input.notes ?? null,
      customFieldValues: input.customFieldValues,
    })

    await applyTrustAction({
      userId: ctx.session.user.id,
      action: TrustAction.LISTING_CREATED,
      context: { pcListingId: created.id },
    })

    // Invalidate stats cache
    listingStatsCache.delete('pc-listing-stats')

    if (created.status === ApprovalStatus.APPROVED) {
      await invalidatePcListingSeo({
        id: created.id,
        gameId: created.gameId,
        cpuId: created.cpuId,
        gpuId: created.gpuId,
      })
    }

    return created
  }),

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
