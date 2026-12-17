import { ResourceError } from '@/lib/errors'
import {
  DeviceBrandsOutputSchema,
  DeviceBrandWithCountsOutputSchema,
  GetDeviceBrandsSchema,
  GetDeviceBrandByIdSchema,
} from '@/schemas/deviceBrand'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'
import { DeviceBrandsRepository } from '@/server/repositories/device-brands.repository'

export const mobileDeviceBrandsRouter = createMobileTRPCRouter({
  get: mobilePublicProcedure
    .input(GetDeviceBrandsSchema)
    .output(DeviceBrandsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new DeviceBrandsRepository(ctx.prisma)
      return repository.list(input ?? {})
    }),

  getById: mobilePublicProcedure
    .input(GetDeviceBrandByIdSchema)
    .output(DeviceBrandWithCountsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new DeviceBrandsRepository(ctx.prisma)
      const brand = await repository.byIdWithCounts(input.id)

      return brand || ResourceError.deviceBrand.notFound()
    }),
})
