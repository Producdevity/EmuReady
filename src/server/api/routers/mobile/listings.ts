import { getDriverVersions } from '@/features/custom-fields/driver/server/driver-catalog'
import { DriverVersionsSchema } from '@/features/custom-fields/driver/shared/driver-version.schemas'
import {
  CommentVoteResultSchema,
  CreateHandheldCommentSchema,
  DeletedCommentSchema,
  EditReportCommentSchema,
  HandheldReportCommentsSchema,
  ReportCommentIdSchema,
  VoteReportCommentSchema,
} from '@/features/reports/comments/shared/report-comment.schemas'
import { createReportCreateService } from '@/features/reports/create/server/report-create.service'
import { createReportDeleteService } from '@/features/reports/delete/server/report-delete.service'
import { createReportEditService } from '@/features/reports/edit/server/report-edit.service'
import { createGameReportsService } from '@/features/reports/game-reports/server/game-reports.service'
import {
  GameReportsPageSchema,
  GetGameReportsPageSchema,
} from '@/features/reports/game-reports/shared/game-reports.schemas'
import { DeletedReportSchema, ReportIdSchema } from '@/features/reports/shared/report.schemas'
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { AppError, ResourceError } from '@/lib/errors'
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
  VoteListingSchema,
} from '@/schemas/mobile'
import {
  createMobileTRPCRouter,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from '@/server/api/mobileContext'
import { handheldReportComments } from '@/server/api/utils/report-comments'
import { recordReportVoted } from '@/server/notifications/events/report-events'
import { assertCanVoteOnReports } from '@/server/policies/report-vote.policy'
import { ListingsRepository } from '@/server/repositories/listings.repository'
import { generateEmulatorConfig } from '@/server/utils/emulator-config/generate'
import { isUserBanned } from '@/server/utils/query-builders'
import { updateListingVoteCounts } from '@/server/utils/vote-counts'
import { handleListingVoteTrustEffects } from '@/server/utils/vote-trust-effects'
import { EMULATOR_CONFIG_FORMATS, findEmulatorConfigType } from '@/shared/emulator-config/formats'
import { isModerator } from '@/utils/permissions'
import { ApprovalStatus, type PrismaClient, type Role } from '@orm/client'

async function getListingsHelper(
  ctx: {
    prisma: PrismaClient
    session?: { user?: { id: string; showNsfw?: boolean; role?: Role } } | null
    viewerId: string | null
  },
  input: GetListingsInput,
) {
  const repository = new ListingsRepository(ctx.prisma)

  const {
    page = 1,
    limit = 20,
    gameIds,
    systemIds,
    deviceIds,
    socIds,
    emulatorIds,
    performanceIds,
    search,
  } = input ?? {}

  const result = await repository.list({
    gameId: gameIds?.[0], // Repository expects single gameId, take first if provided
    systemIds,
    deviceIds,
    socIds,
    emulatorIds,
    performanceIds,
    search,
    page,
    limit,
    userId: ctx.viewerId ?? undefined,
    userRole: ctx.session?.user?.role,
    showNsfw: ctx.session?.user?.showNsfw,
    approvalStatus: ApprovalStatus.APPROVED, // Mobile only sees approved
  })

  // Transform pagination to mobile format
  return {
    listings: result.listings,
    pagination: result.pagination,
  }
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
    .query(async ({ ctx, input }) => getListingsHelper(ctx, input)),

  /**
   * Use 'get' instead - kept for backwards compatibility with Eden
   */
  getListings: mobilePublicProcedure
    .input(GetListingsSchema)
    .query(async ({ ctx, input }) => getListingsHelper(ctx, input)),

  /**
   * Get featured listings
   */
  featured: mobilePublicProcedure.query(async ({ ctx }) => {
    const repository = new ListingsRepository(ctx.prisma)
    return await repository.listFeatured(10, ctx.viewerId ?? undefined)
  }),

  /**
   * Legacy: up to 100 full reports for a game. Kept for app 1.1.x (game screen and compatibility
   * tool); remove once the minimum supported app version uses byGamePaged.
   */
  byGame: mobilePublicProcedure.input(GetListingsByGameSchema).query(async ({ ctx, input }) => {
    const repository = new ListingsRepository(ctx.prisma)
    return await repository.listByGameId(input.gameId, ctx.viewerId ?? undefined)
  }),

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
  byId: mobilePublicProcedure.input(GetListingByIdSchema).query(async ({ ctx, input }) => {
    const repository = new ListingsRepository(ctx.prisma)
    const canSeeBannedUsers = ctx.session?.user ? isModerator(ctx.session.user.role) : false
    return await repository.byIdWithAccess(input.id, ctx.viewerId ?? undefined, canSeeBannedUsers)
  }),

  /**
   * Get user listings
   */
  byUser: mobileProtectedProcedure.input(GetUserListingsSchema).query(async ({ ctx, input }) => {
    const repository = new ListingsRepository(ctx.prisma)
    return await repository.listByUserId(input.userId, {
      userId: ctx.session.user.id,
      userRole: ctx.session.user.role,
      showNsfw: ctx.session.user.showNsfw,
    })
  }),

  /**
   * Create a new listing
   */
  create: mobileProtectedProcedure.input(CreateListingSchema).mutation(async ({ ctx, input }) => {
    const user = ctx.session.user
    const created = await createReportCreateService(ctx.prisma).create({
      reportType: 'handheld',
      author: user,
      report: input,
    })
    return await new ListingsRepository(ctx.prisma).byIdWithAccess(
      created.id,
      user.id,
      isModerator(user.role),
    )
  }),

  /**
   * Change the performance, notes and custom fields of a report. The game, device and emulator are
   * fixed once a report exists; a request that contains them is refused.
   */
  update: mobileProtectedProcedure.input(UpdateListingSchema).mutation(async ({ ctx, input }) => {
    const user = ctx.session.user
    await createReportEditService(ctx.prisma).updateHandheld(input, user)
    return await new ListingsRepository(ctx.prisma).byIdWithAccess(
      input.id,
      user.id,
      isModerator(user.role),
    )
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
   * Vote on a listing
   */
  vote: mobileProtectedProcedure.input(VoteListingSchema).mutation(async ({ ctx, input }) => {
    const userId = ctx.session.user.id
    assertCanVoteOnReports({ isBanned: await isUserBanned(ctx.prisma, userId) })

    const listing = await ctx.prisma.listing.findUnique({
      where: { id: input.listingId },
      select: { authorId: true },
    })

    if (!listing) return ResourceError.listing.notFound()

    const voteResult = await ctx.prisma.$transaction(async (tx) => {
      const existingVote = await tx.vote.findUnique({
        where: { userId_listingId: { userId, listingId: input.listingId } },
      })
      await createUserBlockService(tx).assertCanVote(userId, [listing.authorId], {
        existing: existingVote?.value ?? null,
        next: input.value,
      })

      let result: {
        vote:
          | { id: string; value: boolean; userId: string; listingId: string }
          | { id: string; value: null; removed: true }
        action: 'created' | 'updated' | 'deleted'
        previousValue: boolean | null
      }

      if (!existingVote) {
        const vote = await tx.vote.create({
          data: { value: input.value, listingId: input.listingId, userId },
        })
        await updateListingVoteCounts(tx, input.listingId, 'create', input.value)
        result = { vote, action: 'created', previousValue: null }
      } else if (existingVote.value === input.value) {
        await tx.vote.delete({ where: { id: existingVote.id } })
        await updateListingVoteCounts(tx, input.listingId, 'delete', undefined, existingVote.value)
        result = {
          vote: { id: existingVote.id, value: null, removed: true },
          action: 'deleted',
          previousValue: existingVote.value,
        }
      } else {
        const vote = await tx.vote.update({
          where: { id: existingVote.id },
          data: { value: input.value },
        })
        await updateListingVoteCounts(
          tx,
          input.listingId,
          'update',
          input.value,
          existingVote.value,
        )
        result = { vote, action: 'updated', previousValue: existingVote.value }
      }

      await handleListingVoteTrustEffects({
        tx,
        action: result.action,
        currentValue: input.value,
        previousValue: result.previousValue,
        userId,
        listingId: input.listingId,
        listingType: 'handheld',
        authorId: listing.authorId,
      })
      await recordReportVoted(tx, {
        listingId: input.listingId,
        listingType: 'handheld',
        userId,
        action: result.action,
        value: input.value,
      })

      return result
    })

    return voteResult.vote
  }),

  /**
   * Get user's vote on a listing
   */
  userVote: mobileProtectedProcedure.input(GetUserVoteSchema).query(async ({ ctx, input }) => {
    const vote = await ctx.prisma.vote.findUnique({
      where: { userId_listingId: { userId: ctx.session.user.id, listingId: input.listingId } },
      select: { value: true },
    })

    return vote?.value ?? null
  }),

  /**
   * Get every visible comment of a Handheld report, oldest first, with parentId for nesting replies.
   */
  comments: mobilePublicProcedure.input(HandheldReportCommentsSchema).query(({ ctx, input }) =>
    handheldReportComments(ctx.prisma).flatThread(input.listingId, {
      id: ctx.viewerId,
      role: ctx.session?.user?.role,
    }),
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
   * Get emulator configuration for a listing
   * Returns the configuration file content that the mobile app can use
   * to launch the game with the correct settings
   */
  getEmulatorConfig: mobilePublicProcedure
    .input(GetListingEmulatorConfigSchema)
    .query(async ({ ctx, input }) => {
      // Fetch the listing with all required data
      const repository = new ListingsRepository(ctx.prisma)
      const listing = await repository.findForEmulatorConfig(input.listingId)

      if (!listing) return ResourceError.listing.notFound()
      await createUserBlockService(ctx.prisma).assertReportVisible(ctx.viewerId, listing.authorId)

      const configType = findEmulatorConfigType(input.emulatorType ?? listing.emulator.name)
      if (!configType) return AppError.badRequest('Unsupported emulator type')

      const configResult = generateEmulatorConfig({
        listingId: listing.id,
        packageName: input.packageName,
        emulatorName: configType,
        customFieldValues: listing.customFieldValues,
        target: 'launch',
      })

      const format = EMULATOR_CONFIG_FORMATS[configType]

      return {
        type: configResult.type,
        filename: `${listing.game.id}.${format.extension}`,
        content: configResult.serialized,
        mimeType: format.mimeType,
        metadata: {
          gameTitle: listing.game.title,
          systemName: listing.game.system.name,
          emulatorName: listing.emulator.name,
        },
      }
    }),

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
    .query(async ({ ctx, input }) => {
      const votes = await ctx.prisma.commentVote.findMany({
        where: { userId: ctx.session.user.id, commentId: { in: input.commentIds } },
        select: { commentId: true, value: true },
      })

      const voteMap: Record<string, boolean | null> = {}
      input.commentIds.forEach((id) => (voteMap[id] = null))
      votes.forEach((vote) => (voteMap[vote.commentId] = vote.value))

      return voteMap
    }),
})
