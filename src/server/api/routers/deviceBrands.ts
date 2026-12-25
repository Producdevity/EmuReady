import { ResourceError } from '@/lib/errors'
import {
  createMutationSuccess,
  EntityIdOutputSchema,
  MutationSuccessSchema,
} from '@/schemas/common'
import {
  GetDeviceBrandsSchema,
  GetDeviceBrandByIdSchema,
  CreateDeviceBrandSchema,
  UpdateDeviceBrandSchema,
  DeleteDeviceBrandSchema,
  DeviceBrandSchema,
  DeviceBrandsOutputSchema,
  DeviceBrandStatsOutputSchema,
} from '@/schemas/deviceBrand'
import {
  createTRPCRouter,
  publicProcedure,
  manageDevicesProcedure,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { refreshHardwareCatalog } from '@/server/cache/invalidation'
import { DeviceBrandsRepository } from '@/server/repositories/device-brands.repository'

export const deviceBrandsRouter = createTRPCRouter({
  get: publicProcedure
    .input(GetDeviceBrandsSchema)
    .output(DeviceBrandsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new DeviceBrandsRepository(ctx.prisma)
      return repository.list(input)
    }),

  byId: publicProcedure
    .input(GetDeviceBrandByIdSchema)
    .output(DeviceBrandSchema)
    .query(async ({ ctx, input }) => {
      const repository = new DeviceBrandsRepository(ctx.prisma)
      const brand = await repository.byId(input.id)
      return brand || ResourceError.deviceBrand.notFound()
    }),

  create: manageDevicesProcedure
    .input(CreateDeviceBrandSchema)
    .output(EntityIdOutputSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new DeviceBrandsRepository(ctx.prisma)
      const created = await repository.create(input)
      refreshHardwareCatalog()
      return created
    }),

  update: manageDevicesProcedure
    .input(UpdateDeviceBrandSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new DeviceBrandsRepository(ctx.prisma)
      const { id, ...data } = input
      await repository.update(id, data)
      refreshHardwareCatalog()
      return createMutationSuccess()
    }),

  delete: manageDevicesProcedure
    .input(DeleteDeviceBrandSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new DeviceBrandsRepository(ctx.prisma)
      await repository.delete(input.id)
      refreshHardwareCatalog()
      return createMutationSuccess()
    }),

  stats: viewStatisticsProcedure
    .output(DeviceBrandStatsOutputSchema)
    .query(({ ctx }) => new DeviceBrandsRepository(ctx.prisma).stats()),
})
