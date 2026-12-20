import { createAccountProfileService } from '@/features/accounts/server/account-profile.service'
import { logger } from '@/lib/logger'
import {
  DeleteMobileAccountSchema,
  MobileSessionSchema,
  UpdateMobileProfileSchema,
  ValidateTokenOutputSchema,
  ValidateTokenSchema,
} from '@/schemas/mobileAuth'
import {
  createMobileTRPCRouter,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from '@/server/api/mobileContext'
import { createAccountDeletionService } from '@/server/api/users-composition'
import getErrorMessage from '@/utils/getErrorMessage'

export const mobileAuthRouter = createMobileTRPCRouter({
  /**
   * Validate JWT token
   */
  validateToken: mobilePublicProcedure
    .input(ValidateTokenSchema)
    .output(ValidateTokenOutputSchema)
    .query(async ({ input }) => {
      try {
        const { verifyToken } = await import('@clerk/backend')
        const payload = await verifyToken(input.token, {
          secretKey: process.env.CLERK_SECRET_KEY,
        })

        return {
          valid: true,
          userId: payload.sub,
          expiresAt: payload.exp ? new Date(payload.exp * 1000) : null,
        }
      } catch (error) {
        logger.warn('[mobile.auth] token validation failed', {
          error: getErrorMessage(error),
          tokenLength: input.token?.length,
        })

        return {
          valid: false,
          userId: null,
          expiresAt: null,
        }
      }
    }),
  /**
   * Get current user session info
   */
  getSession: mobileProtectedProcedure
    .input(MobileSessionSchema.optional())
    .query(async ({ ctx }) => {
      const { user } = ctx.session
      const details = await createAccountProfileService(ctx.prisma).sessionDetails(user.id)
      return {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          permissions: user.permissions,
          trustScore: details.trustScore,
          profileImage: details.profileImage,
        },
        isAuthenticated: true,
      }
    }),

  /**
   * Update mobile profile
   */
  updateProfile: mobileProtectedProcedure
    .input(UpdateMobileProfileSchema)
    .mutation(({ ctx, input }) =>
      createAccountProfileService(ctx.prisma).updateProfile(ctx.session.user.id, input),
    ),

  /**
   * Delete account
   */
  deleteAccount: mobileProtectedProcedure
    .input(DeleteMobileAccountSchema)
    .mutation(async ({ ctx }) => {
      await createAccountDeletionService(ctx.prisma).deleteAccount(ctx.session.user.id)

      return { success: true, message: 'Account deleted successfully' }
    }),
})
