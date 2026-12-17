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
  DeviceBrandOutputSchema,
  DeviceBrandsOutputSchema,
  DeviceBrandStatsOutputSchema,
} from '@/schemas/deviceBrand'
import {
  createTRPCRouter,
  publicProcedure,
  manageDevicesProcedure,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { DeviceBrandsRepository } from '@/server/repositories/device-brands.repository'

export const deviceBrandsRouter = createTRPCRouter({
  get: publicProcedure
    .input(GetDeviceBrandsSchema)
    .output(DeviceBrandsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new DeviceBrandsRepository(ctx.prisma)
      return repository.list(input ?? {})
    }),

  byId: publicProcedure
    .input(GetDeviceBrandByIdSchema)
    .output(DeviceBrandOutputSchema)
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
      return repository.create(input)
    }),

  update: manageDevicesProcedure
    .input(UpdateDeviceBrandSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new DeviceBrandsRepository(ctx.prisma)
      const { id, ...data } = input
      await repository.update(id, data)
      return createMutationSuccess()
    }),

  delete: manageDevicesProcedure
    .input(DeleteDeviceBrandSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new DeviceBrandsRepository(ctx.prisma)
      await repository.delete(input.id)
      return createMutationSuccess()
    }),

  stats: viewStatisticsProcedure
    .output(DeviceBrandStatsOutputSchema)
    .query(({ ctx }) => new DeviceBrandsRepository(ctx.prisma).stats()),
})
