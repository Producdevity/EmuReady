import { toHandheldVerification } from '@/features/reports/developer-verification/server/developer-verification.mappers'
import { createDeveloperVerificationService } from '@/features/reports/developer-verification/server/developer-verification.service'
import {
  MobileDeveloperVerificationSchema,
  VerificationRemovedSchema,
} from '@/features/reports/developer-verification/shared/developer-verification.schemas'
import {
  GetListingVerificationsSchema,
  GetMyVerificationsSchema,
  IsVerifiedDeveloperSchema,
  RemoveVerificationSchema,
  VerifyListingSchema,
} from '@/schemas/mobile'
import {
  createMobileTRPCRouter,
  mobileDeveloperProcedure,
  mobileProtectedProcedure,
} from '@/server/api/mobileContext'
import { paginate } from '@/server/utils/pagination'

export const mobileDevelopersRouter = createMobileTRPCRouter({
  /**
   * Get current user's verified emulators
   */
  getMyVerifiedEmulators: mobileDeveloperProcedure.query(async ({ ctx }) => {
    const verifiedDevelopers = await ctx.prisma.verifiedDeveloper.findMany({
      where: { userId: ctx.session.user.id },
      include: { emulator: { select: { id: true, name: true, logo: true } } },
      orderBy: { verifiedAt: 'desc' },
    })

    return verifiedDevelopers.map((vd) => vd.emulator)
  }),

  /**
   * Check if a user is a verified developer for an emulator
   */
  isVerifiedDeveloper: mobileProtectedProcedure
    .input(IsVerifiedDeveloperSchema)
    .query(async ({ ctx, input }) => {
      const verifiedDeveloper = await ctx.prisma.verifiedDeveloper.findUnique({
        where: {
          userId_emulatorId: {
            userId: input.userId,
            emulatorId: input.emulatorId,
          },
        },
      })

      return !!verifiedDeveloper
    }),

  /**
   * Verify a listing as a developer
   */
  verifyListing: mobileDeveloperProcedure
    .input(VerifyListingSchema)
    .output(MobileDeveloperVerificationSchema)
    .mutation(async ({ ctx, input }) => {
      const verification = await createDeveloperVerificationService(ctx.prisma).verify({
        reportType: 'handheld',
        reportId: input.listingId,
        actorId: ctx.session.user.id,
        notes: input.notes,
      })
      return toHandheldVerification(verification)
    }),

  /**
   * Remove a verification
   */
  removeVerification: mobileDeveloperProcedure
    .input(RemoveVerificationSchema)
    .output(VerificationRemovedSchema)
    .mutation(async ({ ctx, input }) => {
      await createDeveloperVerificationService(ctx.prisma).unverify({
        reportType: 'handheld',
        verificationId: input.verificationId,
        actorId: ctx.session.user.id,
        requestingUserRole: ctx.session.user.role,
      })
      return { message: 'Verification removed successfully' }
    }),

  /**
   * Get verifications for a listing
   */
  getListingVerifications: mobileDeveloperProcedure
    .input(GetListingVerificationsSchema)
    .query(async ({ ctx, input }) => {
      return await ctx.prisma.listingDeveloperVerification.findMany({
        where: { listingId: input.listingId },
        include: {
          developer: { select: { id: true, name: true, profileImage: true } },
        },
        orderBy: { verifiedAt: 'desc' },
      })
    }),

  /**
   * Get current user's verifications
   */
  getMyVerifications: mobileDeveloperProcedure
    .input(GetMyVerificationsSchema)
    .query(async ({ ctx, input }) => {
      const { limit, page } = input ?? {}
      const actualLimit = limit ?? 20
      const actualPage = page ?? 1
      const skip = (actualPage - 1) * actualLimit
      const userId = ctx.session.user.id

      const [verifications, total] = await Promise.all([
        ctx.prisma.listingDeveloperVerification.findMany({
          where: { verifiedBy: userId },
          include: {
            listing: {
              include: {
                game: { select: { title: true } },
                emulator: { select: { name: true } },
                device: { include: { brand: { select: { name: true } } } },
              },
            },
          },
          orderBy: { verifiedAt: 'desc' },
          skip,
          take: actualLimit,
        }),
        ctx.prisma.listingDeveloperVerification.count({
          where: { verifiedBy: userId },
        }),
      ])

      const pagination = paginate({ total: total, page: actualPage, limit: actualLimit })

      return {
        verifications,
        pagination,
      }
    }),
})
