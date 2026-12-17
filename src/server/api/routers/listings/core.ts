import { CUSTOM_FIELD_FORM_ORDER } from '@/features/emulators/custom-field-definitions/server/persistence/definition.prisma'
import { createReportCreateService } from '@/features/reports/create/server/report-create.service'
import { createReportDeleteService } from '@/features/reports/delete/server/report-delete.service'
import { toHandheldVerification } from '@/features/reports/developer-verification/server/developer-verification.mappers'
import { createDeveloperVerificationService } from '@/features/reports/developer-verification/server/developer-verification.service'
import {
  HandheldDeveloperVerificationSchema,
  VerificationRemovedSchema,
} from '@/features/reports/developer-verification/shared/developer-verification.schemas'
import { createReportEditService } from '@/features/reports/edit/server/report-edit.service'
import {
  ReportEditAccessSchema,
  UpdatedReportSchema,
} from '@/features/reports/edit/shared/report-edit.schemas'
import {
  CreatedReportSchema,
  DeletedReportSchema,
  ReportIdSchema,
} from '@/features/reports/shared/report.schemas'
import {
  ReportVoteResultSchema,
  VoteHandheldReportSchema,
} from '@/features/reports/votes/shared/report-vote.schemas'
import { ResourceError } from '@/lib/errors'
import {
  CreateListingSchema,
  GetListingByIdSchema,
  GetListingForUserEditSchema,
  GetListingsSchema,
  UnverifyListingSchema,
  UpdateListingUserSchema,
  VerifyListingSchema,
} from '@/schemas/listing'
import {
  authorProcedure,
  createListingProcedure,
  createTRPCRouter,
  developerProcedure,
  protectedProcedure,
  publicProcedure,
} from '@/server/api/trpc'
import { reportVotes } from '@/server/api/utils/report-votes'
import { ListingsRepository } from '@/server/repositories/listings.repository'
import { attachReviewRiskProfileForViewer } from '@/server/services/review-risk.service'
import { roleIncludesRole } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm/client'

export const coreRouter = createTRPCRouter({
  get: publicProcedure.input(GetListingsSchema).query(({ ctx, input }) =>
    new ListingsRepository(ctx.prisma).list({
      systemIds: input.systemIds ?? undefined,
      deviceIds: input.deviceIds ?? undefined,
      socIds: input.socIds ?? undefined,
      emulatorIds: input.emulatorIds ?? undefined,
      performanceIds: input.performanceIds ?? undefined,
      search: input.searchTerm ?? undefined,
      page: input.page,
      limit: input.limit,
      sortField: input.sortField ?? undefined,
      sortDirection: input.sortDirection ?? undefined,
      approvalStatus: input.approvalStatus ?? undefined,
      myListings: input.myListings ?? undefined,
      userId: ctx.session?.user?.id,
      userRole: ctx.session?.user?.role,
      showNsfw: ctx.session?.user?.showNsfw,
      canSeeBannedUsers: roleIncludesRole(ctx.session?.user?.role, Role.MODERATOR),
    }),
  ),

  byId: publicProcedure.input(GetListingByIdSchema).query(async ({ ctx, input }) => {
    const userRole = ctx.session?.user?.role
    const canSeeBannedUsers = roleIncludesRole(userRole, Role.MODERATOR)

    const repository = new ListingsRepository(ctx.prisma)
    const listing = await repository.byIdWithAccess(
      input.id,
      ctx.session?.user?.id,
      canSeeBannedUsers,
    )

    if (!listing) return listing
    return await attachReviewRiskProfileForViewer({
      prisma: ctx.prisma,
      listing,
      userRole,
    })
  }),

  create: createListingProcedure
    .input(CreateListingSchema)
    .output(CreatedReportSchema)
    .mutation(({ ctx, input }) => {
      const { humanVerificationToken, ...report } = input
      return createReportCreateService(ctx.prisma).create(
        { reportType: 'handheld', author: ctx.session.user, report },
        { token: humanVerificationToken, headers: ctx.headers },
      )
    }),

  delete: protectedProcedure
    .input(ReportIdSchema)
    .output(DeletedReportSchema)
    .mutation(({ ctx, input }) =>
      createReportDeleteService(ctx.prisma).delete(
        { reportType: 'handheld', reportId: input.id },
        ctx.session.user,
      ),
    ),

  vote: protectedProcedure
    .input(VoteHandheldReportSchema)
    .output(ReportVoteResultSchema)
    .mutation(({ ctx, input }) =>
      reportVotes(ctx.prisma, 'handheld').vote(
        { reportId: input.listingId, value: input.value },
        ctx.session.user.id,
      ),
    ),

  performanceScales: publicProcedure.query(async ({ ctx }) =>
    ctx.prisma.performanceScale.findMany({ orderBy: { rank: 'asc' } }),
  ),

  statistics: publicProcedure.query(async ({ ctx }) => {
    const [listingsCount, pcListingsCount, gamesCount, emulatorsCount, devicesCount] =
      await Promise.all([
        ctx.prisma.listing.count({
          where: { status: ApprovalStatus.APPROVED },
        }),
        ctx.prisma.pcListing.count({
          where: { status: ApprovalStatus.APPROVED },
        }),
        ctx.prisma.game.count({
          where: { status: ApprovalStatus.APPROVED },
        }),
        ctx.prisma.emulator.count(),
        ctx.prisma.device.count(),
      ])

    return {
      listings: listingsCount,
      pcListings: pcListingsCount,
      totalReports: listingsCount + pcListingsCount,
      games: gamesCount,
      emulators: emulatorsCount,
      devices: devicesCount,
    }
  }),

  featured: publicProcedure.query(({ ctx }) =>
    new ListingsRepository(ctx.prisma).listHomeFeatured({
      viewerId: ctx.session?.user?.id,
      showNsfw: ctx.session?.user?.showNsfw,
    }),
  ),

  canEdit: protectedProcedure
    .input(GetListingForUserEditSchema)
    .output(ReportEditAccessSchema)
    .query(({ ctx, input }) =>
      createReportEditService(ctx.prisma).handheldAccess(input.id, ctx.session.user),
    ),

  update: authorProcedure
    .input(UpdateListingUserSchema)
    .output(UpdatedReportSchema)
    .mutation(({ ctx, input }) =>
      createReportEditService(ctx.prisma).updateHandheld(input, ctx.session.user),
    ),

  getForUserEdit: protectedProcedure
    .input(GetListingForUserEditSchema)
    .query(async ({ ctx, input }) => {
      const listing = await ctx.prisma.listing.findUnique({
        where: { id: input.id },
        select: {
          id: true,
          authorId: true,
          status: true,
          processedAt: true,
          notes: true,
          performanceId: true,
          game: { select: { id: true, title: true, system: { select: { id: true, name: true } } } },
          device: {
            select: { id: true, modelName: true, brand: { select: { id: true, name: true } } },
          },
          emulator: {
            select: {
              id: true,
              name: true,
              customFieldDefinitions: {
                orderBy: CUSTOM_FIELD_FORM_ORDER,
              },
            },
          },
          performance: { select: { id: true, label: true, rank: true } },
          customFieldValues: {
            include: { customFieldDefinition: { include: { category: true } } },
          },
        },
      })

      if (!listing) return ResourceError.listing.notFound()

      // Moderators and higher can edit any listing
      const userRole = ctx.session.user.role
      const isModerator = roleIncludesRole(userRole, Role.MODERATOR)

      if (!isModerator && listing.authorId !== ctx.session.user.id) {
        return ResourceError.listing.canOnlyEditOwn()
      }

      return listing
    }),

  verifyListing: developerProcedure
    .input(VerifyListingSchema)
    .output(HandheldDeveloperVerificationSchema)
    .mutation(async ({ ctx, input }) => {
      const verification = await createDeveloperVerificationService(ctx.prisma).verify({
        reportType: 'handheld',
        reportId: input.listingId,
        actorId: ctx.session.user.id,
        notes: input.notes,
      })
      return toHandheldVerification(verification)
    }),

  unverifyListing: protectedProcedure
    .input(UnverifyListingSchema)
    .output(VerificationRemovedSchema)
    .mutation(async ({ ctx, input }) => {
      await createDeveloperVerificationService(ctx.prisma).unverify({
        reportType: 'handheld',
        reportId: input.listingId,
        actorId: ctx.session.user.id,
      })
      return { message: 'Verification removed successfully' }
    }),
})
