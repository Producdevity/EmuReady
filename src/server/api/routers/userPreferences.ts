import {
  AddDevicePreferencesSchema,
  RemoveDevicePreferenceSchema,
  SocPreferenceSchema,
  UpdateUserPreferencesSchema,
} from '@/schemas/userPreferences'
import { createTRPCRouter, protectedProcedure } from '@/server/api/trpc'
import { UserPreferencesRepository } from '@/server/repositories/user-preferences.repository'

export const userPreferencesRouter = createTRPCRouter({
  get: protectedProcedure.query(async ({ ctx }) => {
    const repository = new UserPreferencesRepository(ctx.prisma)
    return repository.get(ctx.session.user.id)
  }),

  update: protectedProcedure.input(UpdateUserPreferencesSchema).mutation(async ({ ctx, input }) => {
    const repository = new UserPreferencesRepository(ctx.prisma)
    return repository.update(ctx.session.user.id, input)
  }),

  addDevices: protectedProcedure
    .input(AddDevicePreferencesSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new UserPreferencesRepository(ctx.prisma)
      return repository.addDevices(ctx.session.user.id, input)
    }),

  removeDevice: protectedProcedure
    .input(RemoveDevicePreferenceSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new UserPreferencesRepository(ctx.prisma)
      return repository.removeDevice(ctx.session.user.id, input.deviceId)
    }),

  addSoc: protectedProcedure.input(SocPreferenceSchema).mutation(async ({ ctx, input }) => {
    const repository = new UserPreferencesRepository(ctx.prisma)
    return repository.addSoc(ctx.session.user.id, input.socId)
  }),

  removeSoc: protectedProcedure.input(SocPreferenceSchema).mutation(async ({ ctx, input }) => {
    const repository = new UserPreferencesRepository(ctx.prisma)
    return repository.removeSoc(ctx.session.user.id, input.socId)
  }),
})
