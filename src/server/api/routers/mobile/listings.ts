import { getDriverVersions } from '@/features/custom-fields/driver/server/driver-catalog'
import { DriverVersionsSchema } from '@/features/custom-fields/driver/shared/driver-version.schemas'
import {
  CommentVotesSchema,
  CommentVoteResultSchema,
  CreateHandheldCommentSchema,
  DeletedCommentSchema,
  EditReportCommentSchema,
  FlatCommentThreadSchema,
  HandheldReportCommentsSchema,
  ReportCommentIdSchema,
  VoteReportCommentSchema,
} from '@/features/reports/comments/shared/report-comment.schemas'
import { LaunchConfigSchema } from '@/features/reports/config/shared/report-config.schemas'
import { createReportCreateService } from '@/features/reports/create/server/report-create.service'
import { createReportDeleteService } from '@/features/reports/delete/server/report-delete.service'
import { createReportEditService } from '@/features/reports/edit/server/report-edit.service'
import { createGameReportsService } from '@/features/reports/game-reports/server/game-reports.service'
import {
  GameReportsPageSchema,
  GetGameReportsPageSchema,
} from '@/features/reports/game-reports/shared/game-reports.schemas'
import { type ListViewer } from '@/features/reports/list/server/report-list.service'
import {
  FeaturedHandheldReportsSchema,
  HandheldReportDetailSchema,
  MobileHandheldReportsPageSchema,
} from '@/features/reports/list/shared/report-list.schemas'
import { DeletedReportSchema, ReportIdSchema } from '@/features/reports/shared/report.schemas'
import {
  ReportVoteResultSchema,
  VoteHandheldReportSchema,
} from '@/features/reports/votes/shared/report-vote.schemas'
import {
  CreateListingSchema,
  GetListingByIdSchema,
  GetListingEmulatorConfigSchema,
  GetListingsByGameSchema,
  type GetListingsInput,
  GetListingsSchema,
  GetUserListingsSchema,
  GetUserVoteSchema,
  GetUserVotesSchema,
  MobileListingCommentSchema,
  UpdateListingSchema,
} from '@/schemas/mobile'
import {
  createMobileTRPCRouter,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from '@/server/api/mobileContext'
import { handheldReportComments } from '@/server/api/utils/report-comments'
import { reportConfigs, reportDetails, reportLists } from '@/server/api/utils/report-reads'
import { reportVotes } from '@/server/api/utils/report-votes'
import { ApprovalStatus, type PrismaClient, type Role } from '@orm/client'

function mobileViewer(ctx: {
  viewerId: string | null
  session?: { user?: { role: Role; showNsfw?: boolean | null } | null } | null
}): ListViewer {
  return { id: ctx.viewerId, role: ctx.session?.user?.role, showNsfw: ctx.session?.user?.showNsfw }
}

function approvedReportsPage(
  ctx: Parameters<typeof mobileViewer>[0] & { prisma: PrismaClient },
  input: GetListingsInput,
) {
  return reportLists(ctx.prisma).handheldDetailPage(
    {
      gameId: input?.gameIds?.[0],
      systemIds: input?.systemIds,
      deviceIds: input?.deviceIds,
      socIds: input?.socIds,
      emulatorIds: input?.emulatorIds,
      performanceIds: input?.performanceIds,
      search: input?.search,
      approvalStatus: ApprovalStatus.APPROVED,
      page: input?.page ?? 1,
      limit: input?.limit ?? 20,
    },
    mobileViewer(ctx),
  )
}

/** Reads a report back the way the app shows it after a change. */
function reportForApp(
  ctx: Parameters<typeof mobileViewer>[0] & { prisma: PrismaClient },
  id: string,
) {
  return reportDetails(ctx.prisma).handheld(id, mobileViewer(ctx))
}

export const mobileListingsRouter = createMobileTRPCRouter({
  /**
   * Get every driver version at once. Use driverVersions.search instead; installed apps still need this one
   */
  driverVersions: mobilePublicProcedure.output(DriverVersionsSchema).query(getDriverVersions),

  /**
   * Get listings with pagination and filtering
   */
  get: mobilePublicProcedure
    .input(GetListingsSchema)
    .output(MobileHandheldReportsPageSchema)
    .query(({ ctx, input }) => approvedReportsPage(ctx, input)),

  /**
   * Use 'get' instead - kept for backwards compatibility with Eden
   */
  getListings: mobilePublicProcedure
    .input(GetListingsSchema)
    .output(MobileHandheldReportsPageSchema)
    .query(({ ctx, input }) => approvedReportsPage(ctx, input)),

  /**
   * Get featured listings
   */
  featured: mobilePublicProcedure
    .output(FeaturedHandheldReportsSchema)
    .query(({ ctx }) => reportLists(ctx.prisma).bestRated(mobileViewer(ctx), 10)),

  /**
   * Legacy: up to 100 full reports for a game. Kept for app 1.1.x (game screen and compatibility
   * tool); remove once the minimum supported app version uses byGamePaged.
   */
  byGame: mobilePublicProcedure
    .input(GetListingsByGameSchema)
    .output(MobileHandheldReportsPageSchema)
    .query(({ ctx, input }) =>
      reportLists(ctx.prisma).handheldDetailPage(
        { gameId: input.gameId, page: 1, limit: 100 },
        { id: ctx.viewerId, role: undefined },
      ),
    ),

  /**
   * Get a page of a game's reports, newest first. Pass the returned nextCursor to read the next page.
   */
  byGamePaged: mobilePublicProcedure
    .input(GetGameReportsPageSchema)
    .output(GameReportsPageSchema)
    .query(({ ctx, input }) => createGameReportsService(ctx.prisma).page(input, ctx.viewerId)),

  /**
   * Get listing by ID
   */
  byId: mobilePublicProcedure
    .input(GetListingByIdSchema)
    .output(HandheldReportDetailSchema)
    .query(({ ctx, input }) => reportForApp(ctx, input.id)),

  /**
   * Get user listings
   */
  byUser: mobileProtectedProcedure
    .input(GetUserListingsSchema)
    .output(MobileHandheldReportsPageSchema)
    .query(({ ctx, input }) =>
      reportLists(ctx.prisma).handheldDetailPage(
        { authorId: input.userId, approvalStatus: ApprovalStatus.APPROVED, page: 1, limit: 20 },
        mobileViewer(ctx),
      ),
    ),

  /**
   * Create a new listing
   */
  create: mobileProtectedProcedure
    .input(CreateListingSchema)
    .output(HandheldReportDetailSchema)
    .mutation(async ({ ctx, input }) => {
      const created = await createReportCreateService(ctx.prisma).create({
        reportType: 'handheld',
        author: ctx.session.user,
        report: input,
      })
      return reportForApp(ctx, created.id)
    }),

  /**
   * Change the performance, notes and custom fields of a report. The game, device and emulator are
   * fixed once a report exists; a request that contains them is refused.
   */
  update: mobileProtectedProcedure
    .input(UpdateListingSchema)
    .output(HandheldReportDetailSchema)
    .mutation(async ({ ctx, input }) => {
      await createReportEditService(ctx.prisma).updateHandheld(input, ctx.session.user)
      return reportForApp(ctx, input.id)
    }),

  /**
   * Delete a Handheld report. Authors can delete their report only while it waits for review.
   */
  delete: mobileProtectedProcedure
    .input(ReportIdSchema)
    .output(DeletedReportSchema)
    .mutation(({ ctx, input }) =>
      createReportDeleteService(ctx.prisma).delete(
        { reportType: 'handheld', reportId: input.id },
        ctx.session.user,
      ),
    ),

  /**
   * Vote on a Handheld report. Repeating the current vote removes it.
   */
  vote: mobileProtectedProcedure
    .input(VoteHandheldReportSchema)
    .output(ReportVoteResultSchema)
    .mutation(({ ctx, input }) =>
      reportVotes(ctx.prisma, 'handheld').vote(
        { reportId: input.listingId, value: input.value },
        ctx.session.user.id,
      ),
    ),

  /**
   * Get user's vote on a listing
   */
  userVote: mobileProtectedProcedure
    .input(GetUserVoteSchema)
    .output(ReportVoteResultSchema.shape.userVote)
    .query(({ ctx, input }) =>
      reportVotes(ctx.prisma, 'handheld').userVote(input.listingId, ctx.session.user.id),
    ),

  /**
   * Get every visible comment of a Handheld report, oldest first, with parentId for nesting replies.
   */
  comments: mobilePublicProcedure
    .input(HandheldReportCommentsSchema)
    .output(FlatCommentThreadSchema)
    .query(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).flatThread(input.listingId, mobileViewer(ctx)),
    ),

  /**
   * Create a comment
   */
  createComment: mobileProtectedProcedure
    .input(CreateHandheldCommentSchema)
    .output(MobileListingCommentSchema)
    .mutation(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).create({
        reportId: input.listingId,
        content: input.content,
        userId: ctx.session.user.id,
        parentId: input.parentId,
        challengeMode: 'block',
        headers: ctx.headers,
      }),
    ),

  /**
   * Update a comment
   */
  updateComment: mobileProtectedProcedure
    .input(EditReportCommentSchema)
    .output(MobileListingCommentSchema)
    .mutation(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).edit({ ...input, actor: ctx.session.user }),
    ),

  /**
   * Delete a comment
   */
  deleteComment: mobileProtectedProcedure
    .input(ReportCommentIdSchema)
    .output(DeletedCommentSchema)
    .mutation(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).delete({ ...input, actor: ctx.session.user }),
    ),

  /**
   * The settings the app starts the game with, for a report the viewer may open.
   */
  getEmulatorConfig: mobilePublicProcedure
    .input(GetListingEmulatorConfigSchema)
    .output(LaunchConfigSchema)
    .query(({ ctx, input }) =>
      reportConfigs(ctx.prisma, 'handheld').launchConfig(input, mobileViewer(ctx)),
    ),

  /**
   * Vote on a Handheld report comment. Repeating the current vote, or voting null, removes it.
   */
  voteComment: mobileProtectedProcedure
    .input(VoteReportCommentSchema)
    .output(CommentVoteResultSchema)
    .mutation(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).vote(input, ctx.session.user.id),
    ),

  /**
   * Get user votes for multiple comments
   */
  getUserCommentVotes: mobileProtectedProcedure
    .input(GetUserVotesSchema)
    .output(CommentVotesSchema)
    .query(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).votesOn(input.commentIds, ctx.session.user.id),
    ),
})
