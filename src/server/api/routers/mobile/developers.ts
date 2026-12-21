import { toHandheldVerification } from '@/features/reports/developer-verification/server/developer-verification.mappers'
import { DeveloperVerificationRepository } from '@/features/reports/developer-verification/server/developer-verification.repository'
import { createDeveloperVerificationService } from '@/features/reports/developer-verification/server/developer-verification.service'
import {
  MobileDeveloperVerificationSchema,
  RemoveDeveloperVerificationSchema,
  VerificationRemovedSchema,
} from '@/features/reports/developer-verification/shared/developer-verification.schemas'
import {
  GetListingVerificationsSchema,
  GetMyVerificationsSchema,
  IsVerifiedDeveloperSchema,
  VerifyListingSchema,
} from '@/schemas/mobile'
import {
  createMobileTRPCRouter,
  mobileDeveloperProcedure,
  mobileProtectedProcedure,
} from '@/server/api/mobileContext'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'

export const mobileDevelopersRouter = createMobileTRPCRouter({
  getMyVerifiedEmulators: mobileDeveloperProcedure.query(({ ctx }) =>
    new VerifiedDeveloperRepository(ctx.prisma).emulators(ctx.session.user.id),
  ),

  isVerifiedDeveloper: mobileProtectedProcedure
    .input(IsVerifiedDeveloperSchema)
    .query(({ ctx, input }) =>
      new VerifiedDeveloperRepository(ctx.prisma).isVerified(input.userId, input.emulatorId),
    ),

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

  removeVerification: mobileDeveloperProcedure
    .input(RemoveDeveloperVerificationSchema)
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

  getListingVerifications: mobileDeveloperProcedure
    .input(GetListingVerificationsSchema)
    .query(({ ctx, input }) =>
      new DeveloperVerificationRepository(ctx.prisma).handheldReportVerifications(input.listingId),
    ),

  getMyVerifications: mobileDeveloperProcedure
    .input(GetMyVerificationsSchema)
    .query(async ({ ctx, input }) => {
      const pagination = resolvePagination(input, 20)
      const { verifications, total } = await new DeveloperVerificationRepository(
        ctx.prisma,
      ).handheldVerificationsBy(ctx.session.user.id, {
        skip: pagination.skip,
        take: pagination.take,
      })
      return { verifications, pagination: paginationResult(total, pagination) }
    }),
})
