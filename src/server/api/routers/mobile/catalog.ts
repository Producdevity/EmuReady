import { DeviceCompatibilityResponseSchema, GetDeviceCompatibilitySchema } from '@/schemas/mobile'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'
import { getDeviceCompatibility } from '@/server/services/catalog.service'

/** Used by RetroCatalog (retrocatalog.com) to show EmuReady compatibility data. */
export const mobileCatalogRouter = createMobileTRPCRouter({
  getDeviceCompatibility: mobilePublicProcedure
    .input(GetDeviceCompatibilitySchema)
    .output(DeviceCompatibilityResponseSchema)
    .query(async ({ ctx, input }) => {
      return getDeviceCompatibility(input, {
        prisma: ctx.prisma,
        userRole: ctx.session?.user?.role,
        userId: ctx.session?.user?.id,
      })
    }),
})
