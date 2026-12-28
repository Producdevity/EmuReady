import { PrivacyRepository } from '@/features/social/server/privacy.repository'
import {
  PrivacySettingsSchema,
  UpdatePrivacySchema,
} from '@/features/social/shared/privacy.schemas'
import { createUserSummaryService } from '@/features/users/server/user-summary.service'
import { MobileOwnProfileOutputSchema } from '@/features/users/shared/user-output.schemas'
import { UpdateUserSchema } from '@/features/users/shared/user.schemas'
import {
  AddDevicePreferenceSchema,
  BulkUpdateDevicePreferencesSchema,
  BulkUpdateSocPreferencesSchema,
  GetUserProfileSchema,
  RemoveDevicePreferenceSchema,
  UpdateUserPreferencesSchema,
} from '@/schemas/mobile'
import { createMobileTRPCRouter, mobileProtectedProcedure } from '@/server/api/mobileContext'
import { createUserService } from '@/server/api/users-composition'
import { createActorFromSession } from '@/server/auth/actor'
import { UserPreferencesRepository } from '@/server/repositories/user-preferences.repository'

export const mobilePreferencesRouter = createMobileTRPCRouter({
  get: mobileProtectedProcedure.query(async ({ ctx }) => {
    const repo = new UserPreferencesRepository(ctx.prisma)
    return repo.get(ctx.session.user.id)
  }),

  update: mobileProtectedProcedure
    .input(UpdateUserPreferencesSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new UserPreferencesRepository(ctx.prisma)
      return repo.update(ctx.session.user.id, input)
    }),

  // Individual device writes remain part of the documented public mobile API.
  addDevice: mobileProtectedProcedure
    .input(AddDevicePreferenceSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new UserPreferencesRepository(ctx.prisma)
      return repo.addDevice(ctx.session.user.id, input.deviceId)
    }),

  removeDevice: mobileProtectedProcedure
    .input(RemoveDevicePreferenceSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new UserPreferencesRepository(ctx.prisma)
      return repo.removeDevice(ctx.session.user.id, input.deviceId)
    }),

  bulkUpdateDevices: mobileProtectedProcedure
    .input(BulkUpdateDevicePreferencesSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new UserPreferencesRepository(ctx.prisma)
      return repo.bulkUpdateDevices(ctx.session.user.id, input.deviceIds)
    }),

  bulkUpdateSocs: mobileProtectedProcedure
    .input(BulkUpdateSocPreferencesSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new UserPreferencesRepository(ctx.prisma)
      return repo.bulkUpdateSocs(ctx.session.user.id, input.socIds)
    }),

  currentProfile: mobileProtectedProcedure
    .output(MobileOwnProfileOutputSchema)
    .query(({ ctx }) => createUserSummaryService(ctx.prisma).ownProfile(ctx.session.user.id)),

  profile: mobileProtectedProcedure
    .input(GetUserProfileSchema)
    .query(({ ctx, input }) =>
      createUserSummaryService(ctx.prisma).profile(input.userId, ctx.session.user),
    ),

  updateProfile: mobileProtectedProcedure
    .input(UpdateUserSchema)
    .mutation(async ({ ctx, input }) => {
      const service = createUserService(ctx.prisma)
      return (await service.update(createActorFromSession(ctx.session), input)).profile
    }),

  privacy: mobileProtectedProcedure
    .output(PrivacySettingsSchema)
    .query(({ ctx }) => new PrivacyRepository(ctx.prisma).privacy(ctx.session.user.id)),

  updatePrivacy: mobileProtectedProcedure
    .input(UpdatePrivacySchema)
    .output(PrivacySettingsSchema)
    .mutation(({ ctx, input }) =>
      new PrivacyRepository(ctx.prisma).updatePrivacy(ctx.session.user.id, input),
    ),
})
