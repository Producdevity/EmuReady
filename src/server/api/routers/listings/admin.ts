import { CUSTOM_FIELD_FORM_ORDER } from '@/features/emulators/custom-field-definitions/server/persistence/definition.prisma'
import { ReportAdminEditService } from '@/features/reports/approval/server/report-admin-edit.service'
import { ReportApprovalRepository } from '@/features/reports/approval/server/report-approval.repository'
import { ReportApprovalService } from '@/features/reports/approval/server/report-approval.service'
import { ReportReviewRepository } from '@/features/reports/approval/server/report-review.repository'
import { cachedReportStats } from '@/features/reports/approval/server/report-stats'
import {
  ReportApprovalResultSchema,
  BulkApprovalResultSchema,
  BulkRejectionResultSchema,
} from '@/features/reports/approval/shared/report-approval.schemas'
import { ResourceError } from '@/lib/errors'
import { ListingType } from '@/schemas/common'
import {
  ApproveListingSchema,
  RejectListingSchema,
  GetProcessedSchema,
  GetPendingListingsSchema,
  GetListingModeratorInfoSchema,
  OverrideApprovalStatusSchema,
  BulkApproveListingsSchema,
  BulkRejectListingsSchema,
  GetListingForEditSchema,
  UpdateListingAdminSchema,
  GetAllListingsAdminSchema,
  GetListingByIdSchema,
  ResetListingToPendingSchema,
} from '@/schemas/listing'
import {
  createTRPCRouter,
  moderatorProcedure,
  superAdminProcedure,
  adminProcedure,
  developerProcedure,
  viewStatisticsProcedure,
  protectedProcedure,
  permissionProcedure,
} from '@/server/api/trpc'
import { ListingsRepository } from '@/server/repositories/listings.repository'
import { PcListingsRepository } from '@/server/repositories/pc-listings.repository'
import { autoRejectRiskyHandheldReports } from '@/server/services/review-risk-auto-reject.service'
import {
  attachReviewRiskProfiles,
  computeReviewRiskProfiles,
  getAutoRejectableReviewRiskPreviewForCandidates,
  getRiskOnlyReviewPage,
} from '@/server/services/review-risk.service'
import { generateEmulatorConfig } from '@/server/utils/emulator-config/generate'
import { paginate } from '@/server/utils/pagination'
import { PERMISSIONS } from '@/utils/permission-system'
import { hasRolePermission } from '@/utils/permissions'
import { ApprovalStatus, Role } from '@orm'
import { Prisma } from '@orm/client'

const mode = Prisma.QueryMode.insensitive

export const adminRouter = createTRPCRouter({
  moderatorInfo: moderatorProcedure
    .input(GetListingModeratorInfoSchema)
    .query(async ({ ctx, input }) => {
      return input.type === ListingType.enum.handheld
        ? new ListingsRepository(ctx.prisma).getModeratorInfo(input.id)
        : new PcListingsRepository(ctx.prisma).getModeratorInfo(input.id)
    }),

  getPending: developerProcedure.input(GetPendingListingsSchema).query(async ({ ctx, input }) => {
    const repository = new ListingsRepository(ctx.prisma)
    const {
      search,
      page = 1,
      limit = 20,
      sortField,
      sortDirection,
      riskFilter = 'all',
    } = input ?? {}
    const filterRiskyListings = riskFilter === 'risky'
    let emulatorIds: string[] | undefined

    // For developers, only show listings for their verified emulators
    if (!hasRolePermission(ctx.session.user.role, Role.MODERATOR)) {
      emulatorIds = await repository.listVerifiedEmulatorIdsByUserId(ctx.session.user.id)

      if (emulatorIds.length === 0) {
        return {
          listings: [],
          pagination: paginate({ total: 0, page, limit }),
        }
      }
    }

    if (filterRiskyListings) {
      const riskPage = await getRiskOnlyReviewPage({
        prisma: ctx.prisma,
        page,
        limit,
        loadCandidates: () =>
          repository.getPendingListingRiskCandidates({
            emulatorIds,
            search,
            sortField,
            sortDirection,
          }),
        loadItemsByIds: (listingIds) =>
          repository.getPendingListingsByIds(listingIds, {
            emulatorIds,
            search,
          }),
      })

      return {
        listings: riskPage.items,
        pagination: paginate({ total: riskPage.total, page, limit }),
      }
    }

    const result = await repository.getPendingListings({
      emulatorIds,
      search,
      page,
      limit,
      sortField,
      sortDirection,
    })

    const riskProfiles = await computeReviewRiskProfiles(ctx.prisma, result.listings)
    const paginatedListings = attachReviewRiskProfiles(result.listings, riskProfiles)

    return {
      listings: paginatedListings,
      pagination: result.pagination,
    }
  }),

  approve: protectedProcedure
    .input(ApproveListingSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).changeStatus({
        reportId: input.listingId,
        reportType: 'handheld',
        newStatus: ApprovalStatus.APPROVED,
        intent: 'review',
        actor: ctx.session.user,
      }),
    ),

  reject: protectedProcedure
    .input(RejectListingSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).changeStatus({
        reportId: input.listingId,
        reportType: 'handheld',
        newStatus: ApprovalStatus.REJECTED,
        intent: 'review',
        actor: ctx.session.user,
        notes: input.notes,
      }),
    ),

  resetToPending: moderatorProcedure
    .input(ResetListingToPendingSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).changeStatus({
        reportId: input.listingId,
        reportType: 'handheld',
        newStatus: ApprovalStatus.PENDING,
        intent: 'reset',
        actor: ctx.session.user,
      }),
    ),

  getProcessed: superAdminProcedure
    .input(GetProcessedSchema)
    .query(({ ctx, input }) => new ReportReviewRepository(ctx.prisma).processedHandheld(input)),

  overrideStatus: superAdminProcedure
    .input(OverrideApprovalStatusSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).changeStatus({
        reportId: input.listingId,
        reportType: 'handheld',
        newStatus: input.newStatus,
        intent: 'override',
        actor: ctx.session.user,
        notes: input.overrideNotes,
      }),
    ),

  bulkApprove: protectedProcedure
    .input(BulkApproveListingsSchema)
    .output(BulkApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).bulkApprove({
        reportIds: input.listingIds,
        reportType: 'handheld',
        actor: ctx.session.user,
      }),
    ),

  bulkReject: protectedProcedure
    .input(BulkRejectListingsSchema)
    .output(BulkRejectionResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportApprovalService(new ReportApprovalRepository(ctx.prisma)).bulkReject({
        reportIds: input.listingIds,
        reportType: 'handheld',
        actor: ctx.session.user,
        notes: input.notes,
      }),
    ),

  autoRejectRiskyPreview: adminProcedure.query(async ({ ctx }) => {
    const repository = new ListingsRepository(ctx.prisma)

    return getAutoRejectableReviewRiskPreviewForCandidates({
      prisma: ctx.prisma,
      loadCandidates: () => repository.getPendingListingRiskCandidates({}),
    })
  }),

  autoRejectRisky: adminProcedure.mutation(async ({ ctx }) => {
    const adminUserId = ctx.session.user.id

    const adminUserExists = await ctx.prisma.user.findUnique({
      where: { id: adminUserId },
      select: { id: true },
    })
    if (!adminUserExists) return ResourceError.user.notInDatabase(adminUserId)

    return autoRejectRiskyHandheldReports({
      prisma: ctx.prisma,
      actor: ctx.session.user,
    })
  }),

  stats: viewStatisticsProcedure.query(({ ctx }) =>
    cachedReportStats(new ReportReviewRepository(ctx.prisma), 'handheld'),
  ),

  get: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(GetAllListingsAdminSchema)
    .query(async ({ ctx, input }) => {
      const {
        page,
        limit,
        sortField,
        sortDirection,
        search,
        statusFilter,
        systemFilter,
        emulatorFilter,
      } = input
      const skip = (page - 1) * limit

      const baseWhere: Prisma.ListingWhereInput = {
        ...(statusFilter && { status: statusFilter }),
        ...(systemFilter && { game: { systemId: systemFilter } }),
        ...(emulatorFilter && { emulatorId: emulatorFilter }),
      }

      const searchWhere: Prisma.ListingWhereInput = search
        ? {
            OR: [
              { game: { title: { contains: search, mode } } },
              { author: { name: { contains: search, mode } } },
              { notes: { contains: search, mode } },
            ],
          }
        : {}

      const whereClause: Prisma.ListingWhereInput = {
        ...baseWhere,
        ...searchWhere,
      }

      // Handle sorting
      let orderBy: Prisma.ListingOrderByWithRelationInput = {
        createdAt: 'desc',
      }
      if (sortField && sortDirection) {
        switch (sortField) {
          case 'game.title':
            orderBy = { game: { title: sortDirection } }
            break
          case 'game.system.name':
            orderBy = { game: { system: { name: sortDirection } } }
            break
          case 'device':
            orderBy = { device: { modelName: sortDirection } }
            break
          case 'emulator.name':
            orderBy = { emulator: { name: sortDirection } }
            break
          case 'performance.rank':
            orderBy = { performance: { rank: sortDirection } }
            break
          case 'author.name':
            orderBy = { author: { name: sortDirection } }
            break
          case 'status':
            orderBy = { status: sortDirection }
            break
          case 'createdAt':
            orderBy = { createdAt: sortDirection }
            break
        }
      }

      const listings = await ctx.prisma.listing.findMany({
        where: whereClause,
        include: {
          game: { include: { system: true } },
          device: { include: { brand: true, soc: true } },
          emulator: true,
          author: { select: { id: true, name: true } },
          performance: true,
        },
        orderBy,
        skip,
        take: limit,
      })

      const totalListings = await ctx.prisma.listing.count({
        where: whereClause,
      })

      const pagination = paginate({ total: totalListings, page, limit: limit })

      return {
        listings,
        pagination,
      }
    }),

  getForEdit: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(GetListingForEditSchema)
    .query(async ({ ctx, input }) => {
      const listing = await ctx.prisma.listing.findUnique({
        where: { id: input.id },
        include: {
          game: { include: { system: true } },
          device: { include: { brand: true, soc: true } },
          emulator: {
            include: {
              customFieldDefinitions: {
                orderBy: CUSTOM_FIELD_FORM_ORDER,
              },
            },
          },
          author: { select: { id: true, name: true } },
          performance: true,
          customFieldValues: {
            include: { customFieldDefinition: { include: { category: true } } },
          },
        },
      })

      return listing || ResourceError.listing.notFound()
    }),

  updateListing: permissionProcedure(PERMISSIONS.APPROVE_LISTINGS)
    .input(UpdateListingAdminSchema)
    .output(ReportApprovalResultSchema)
    .mutation(({ ctx, input }) =>
      new ReportAdminEditService(new ReportApprovalRepository(ctx.prisma)).updateHandheld(
        input,
        ctx.session.user,
      ),
    ),

  getListingConfig: protectedProcedure.input(GetListingByIdSchema).query(async ({ ctx, input }) => {
    // Check if user has admin permissions or is a verified developer for this emulator
    const isAdmin = hasRolePermission(ctx.session.user.role, Role.ADMIN)
    const isDeveloper = hasRolePermission(ctx.session.user.role, Role.DEVELOPER)

    if (!isAdmin && !isDeveloper) {
      return ResourceError.listing.requiresAdminOrDeveloper()
    }

    const listing = await ctx.prisma.listing.findUnique({
      where: { id: input.id },
      include: {
        game: {
          select: {
            id: true,
            title: true,
            system: { select: { id: true, name: true, key: true } },
          },
        },
        emulator: { select: { id: true, name: true } },
        customFieldValues: {
          include: {
            customFieldDefinition: {
              select: {
                id: true,
                name: true,
                label: true,
                type: true,
                options: true,
              },
            },
          },
        },
      },
    })

    if (!listing) {
      return ResourceError.listing.notFound()
    }

    // For developers, verify they can access this emulator's config
    if (isDeveloper && !isAdmin) {
      const verifiedDeveloper = await ctx.prisma.verifiedDeveloper.findUnique({
        where: {
          userId_emulatorId: { userId: ctx.session.user.id, emulatorId: listing.emulatorId },
        },
      })

      if (!verifiedDeveloper) return ResourceError.listing.mustBeVerifiedToViewConfigs()
    }

    const configResult = generateEmulatorConfig({
      listingId: listing.id,
      emulatorName: listing.emulator.name,
      customFieldValues: listing.customFieldValues,
      target: 'file',
    })

    return {
      type: configResult.type,
      filename: configResult.filename,
      content: configResult.serialized,
      listing: {
        id: listing.id,
        game: listing.game.title,
        system: listing.game.system.name,
        emulator: listing.emulator.name,
      },
    }
  }),
})
