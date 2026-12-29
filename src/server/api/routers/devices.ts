import { ResourceError } from '@/lib/errors'
import {
  createMutationSuccess,
  EntityIdOutputSchema,
  MutationSuccessSchema,
} from '@/schemas/common'
import {
  CreateDeviceSchema,
  DeleteDeviceSchema,
  DeviceOptionsOutputSchema,
  DeviceWithCountsOutputSchema,
  DeviceStatsOutputSchema,
  DevicesByIdsOutputSchema,
  DevicesOutputSchema,
  GetDeviceByIdSchema,
  GetDeviceOptionsSchema,
  GetDevicesByIdsSchema,
  GetDevicesSchema,
  GetTrendingDevicesSummarySchema,
  TrendingDevicesOutputSchema,
  TrendingDevicesSummaryOutputSchema,
  UpdateDeviceSchema,
} from '@/schemas/device'
import {
  createTRPCRouter,
  manageDevicesProcedure,
  publicProcedure,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { refreshHardwareCatalog } from '@/server/cache/invalidation'
import { DevicesRepository } from '@/server/repositories/devices.repository'

export const devicesRouter = createTRPCRouter({
  get: publicProcedure
    .input(GetDevicesSchema)
    .output(DevicesOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new DevicesRepository(ctx.prisma)
      return repository.list(input, ctx.session?.user?.showNsfw)
    }),

  options: publicProcedure
    .input(GetDeviceOptionsSchema)
    .output(DeviceOptionsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new DevicesRepository(ctx.prisma)
      return repository.options(input)
    }),

  byId: publicProcedure
    .input(GetDeviceByIdSchema)
    .output(DeviceWithCountsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new DevicesRepository(ctx.prisma)
      const device = await repository.byIdWithCounts(input.id, ctx.session?.user?.showNsfw)
      return device ?? ResourceError.device.notFound()
    }),

  getByIds: publicProcedure
    .input(GetDevicesByIdsSchema)
    .output(DevicesByIdsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new DevicesRepository(ctx.prisma)
      return await repository.listByIds(input.ids)
    }),

  create: manageDevicesProcedure
    .input(CreateDeviceSchema)
    .output(EntityIdOutputSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new DevicesRepository(ctx.prisma)
      const created = await repository.create(input)
      refreshHardwareCatalog()
      return created
    }),

  update: manageDevicesProcedure
    .input(UpdateDeviceSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new DevicesRepository(ctx.prisma)
      const { id, ...data } = input
      await repository.update(id, data)
      refreshHardwareCatalog()
      return createMutationSuccess()
    }),

  delete: manageDevicesProcedure
    .input(DeleteDeviceSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new DevicesRepository(ctx.prisma)
      await repository.delete(input.id)
      refreshHardwareCatalog()
      return createMutationSuccess()
    }),

  stats: viewStatisticsProcedure.output(DeviceStatsOutputSchema).query(async ({ ctx }) => {
    const repository = new DevicesRepository(ctx.prisma)
    return repository.stats()
  }),

  trending: publicProcedure.output(TrendingDevicesOutputSchema).query(async ({ ctx }) => {
    const repository = new DevicesRepository(ctx.prisma)
    return repository.getTrendingDevices(undefined, { showNsfw: ctx.session?.user?.showNsfw })
  }),

  trendingSummary: publicProcedure
    .input(GetTrendingDevicesSummarySchema)
    .output(TrendingDevicesSummaryOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new DevicesRepository(ctx.prisma)
      return repository.getTrendingDevicesSummary(input.limit, ctx.session?.user?.showNsfw)
    }),
})
