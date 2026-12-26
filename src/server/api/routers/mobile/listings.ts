import { getDriverVersions } from '@/features/custom-fields/driver/server/driver-catalog'
import { DriverVersionsSchema } from '@/features/custom-fields/driver/shared/driver-version.schemas'
import {
  GetHandheldFilterCountsSchema,
  HandheldFilterCountsSchema,
} from '@/features/reports/browse/shared/filter-counts.schemas'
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
import { createReportEditService } from '@/features/reports/edit/server/report-edit.service'
import {
  GameReportsPageSchema,
  GetGameReportsPageSchema,
} from '@/features/reports/game-reports/shared/game-reports.schemas'
import { createOwnReportsService } from '@/features/reports/history/server/own-reports.service'
import {
  GetOwnReportsSchema,
  OwnHandheldReportsPageSchema,
} from '@/features/reports/history/shared/history.schemas'
import {
  FeaturedHandheldReportsSchema,
  HandheldReportDetailSchema,
  MobileHandheldReportListSchema,
  MobileHandheldReportsPageSchema,
} from '@/features/reports/list/shared/report-list.schemas'
import { reportViewer } from '@/features/reports/server/report-visibility.policy'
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
  mobileCreateListingProcedure,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from '@/server/api/mobileContext'
import {
  handheldReportComments,
  mobileGameReports,
  reportBrowsing,
  reportConfigs,
  reportDeletion,
  reportDetails,
  reportLists,
  reportVotes,
} from '@/server/api/reports-composition'
import { ApprovalStatus } from '@orm/client'

function approvedReportsPage(
  ctx: { prisma: Parameters<typeof reportLists>[0]; session: Parameters<typeof reportViewer>[0] },
  input: GetListingsInput,
) {
  const lists = reportLists(ctx.prisma)
  const viewer = reportViewer(ctx.session)
  const query = {
    gameIds: input.gameIds,
    systemIds: input.systemIds,
    deviceIds: input.deviceIds,
    socIds: input.socIds,
    emulatorIds: input.emulatorIds,
    performanceIds: input.performanceIds,
    search: input.search,
    approvalStatus: ApprovalStatus.APPROVED,
    page: input.page,
    limit: input.limit,
  }
  return input.includeCustomFieldValues
    ? lists.handheldDetailPage(query, viewer)
    : lists.handheldPageWithNotes(query, viewer)
}

function reportForApp(
  ctx: { prisma: Parameters<typeof reportLists>[0]; session: Parameters<typeof reportViewer>[0] },
  id: string,
) {
  return reportDetails(ctx.prisma).handheld(id, reportViewer(ctx.session))
}

export const mobileListingsRouter = createMobileTRPCRouter({
  /**
   * Get every driver version at once. Use driverVersions.search instead; installed apps still need this one
   */
  driverVersions: mobilePublicProcedure.output(DriverVersionsSchema).query(getDriverVersions),

  get: mobilePublicProcedure
    .input(GetListingsSchema)
    .output(MobileHandheldReportListSchema)
    .query(({ ctx, input }) => approvedReportsPage(ctx, input)),

  /**
   * Get the approved reports per rating for every option of the filters of 'get'. The choices of a
   * filter do not narrow its own options; devices and SoCs are one filter. Ratings are no input,
   * because each has its own count.
   */
  filterCounts: mobilePublicProcedure
    .input(GetHandheldFilterCountsSchema)
    .output(HandheldFilterCountsSchema)
    .query(({ ctx, input }) =>
      reportBrowsing(ctx.prisma).filterCounts.handheld(input, reportViewer(ctx.session)),
    ),

  /**
   * Use 'get' instead - kept for backwards compatibility with Eden
   */
  getListings: mobilePublicProcedure
    .input(GetListingsSchema)
    .output(MobileHandheldReportListSchema)
    .query(({ ctx, input }) => approvedReportsPage(ctx, input)),

  featured: mobilePublicProcedure
    .output(FeaturedHandheldReportsSchema)
    .query(({ ctx }) => reportLists(ctx.prisma).bestRated(reportViewer(ctx.session), 10)),

  /**
   * Legacy: up to 100 full reports for a game. Kept for app 1.1.x (game screen and compatibility
   * tool); remove once the minimum supported app version uses byGamePaged.
   */
  byGame: mobilePublicProcedure
    .input(GetListingsByGameSchema)
    .output(MobileHandheldReportsPageSchema)
    .query(({ ctx, input }) =>
      reportLists(ctx.prisma).handheldDetailPage(
        { gameId: input.gameId, approvedOrOwnPending: true, page: 1, limit: 100 },
        reportViewer(ctx.session),
      ),
    ),

  /**
   * Get a page of a game's reports, newest first. Pass the returned nextCursor to read the next page.
   */
  byGamePaged: mobilePublicProcedure
    .input(GetGameReportsPageSchema)
    .output(GameReportsPageSchema)
    .query(({ ctx, input }) =>
      mobileGameReports(ctx.prisma).page(input, reportViewer(ctx.session)),
    ),

  byId: mobilePublicProcedure
    .input(GetListingByIdSchema)
    .output(HandheldReportDetailSchema)
    .query(({ ctx, input }) => reportForApp(ctx, input.id)),

  /**
   * Legacy: the first 20 approved reports of a user. Kept for installed apps, whose My reports screen
   * calls it; remove once the minimum supported app version uses mine.
   */
  byUser: mobileProtectedProcedure
    .input(GetUserListingsSchema)
    .output(MobileHandheldReportsPageSchema)
    .query(({ ctx, input }) =>
      reportLists(ctx.prisma).handheldDetailPage(
        { authorId: input.userId, approvalStatus: ApprovalStatus.APPROVED, page: 1, limit: 20 },
        reportViewer(ctx.session),
      ),
    ),

  /**
   * Get a page of the signed-in user's own Handheld reports in every status, newest first. Pass the
   * returned nextCursor to read the next page.
   */
  mine: mobileProtectedProcedure
    .input(GetOwnReportsSchema)
    .output(OwnHandheldReportsPageSchema)
    .query(({ ctx, input }) =>
      createOwnReportsService(ctx.prisma).handheld(ctx.session.user.id, input),
    ),

  create: mobileCreateListingProcedure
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
      reportDeletion(ctx.prisma).delete(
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
        ctx.session.user,
      ),
    ),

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
      handheldReportComments(ctx.prisma).flatThread(input.listingId, reportViewer(ctx.session)),
    ),

  createComment: mobileProtectedProcedure
    .input(CreateHandheldCommentSchema)
    .output(MobileListingCommentSchema)
    .mutation(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).create({
        reportId: input.listingId,
        content: input.content,
        actor: ctx.session.user,
        parentId: input.parentId,
        challengeMode: 'block',
        headers: ctx.headers,
      }),
    ),

  updateComment: mobileProtectedProcedure
    .input(EditReportCommentSchema)
    .output(MobileListingCommentSchema)
    .mutation(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).edit({ ...input, actor: ctx.session.user }),
    ),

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
      reportConfigs(ctx.prisma, 'handheld').launchConfig(input, reportViewer(ctx.session)),
    ),

  /**
   * Vote on a Handheld report comment. Repeating the current vote, or voting null, removes it.
   */
  voteComment: mobileProtectedProcedure
    .input(VoteReportCommentSchema)
    .output(CommentVoteResultSchema)
    .mutation(({ ctx, input }) => handheldReportComments(ctx.prisma).vote(input, ctx.session.user)),

  getUserCommentVotes: mobileProtectedProcedure
    .input(GetUserVotesSchema)
    .output(CommentVotesSchema)
    .query(({ ctx, input }) =>
      handheldReportComments(ctx.prisma).votesOn(input.commentIds, ctx.session.user.id),
    ),
})
