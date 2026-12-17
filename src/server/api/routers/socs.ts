import { ResourceError } from '@/lib/errors'
import {
  createMutationSuccess,
  EntityIdOutputSchema,
  MutationSuccessSchema,
} from '@/schemas/common'
import {
  CreateSoCSchema,
  DeleteSoCSchema,
  GetSoCByIdSchema,
  GetSoCOptionsSchema,
  GetSoCsSchema,
  UpdateSoCSchema,
  GetSoCsByIdsSchema,
  SoCManufacturersOutputSchema,
  SoCOptionListOutputSchema,
  SoCOptionsOutputSchema,
  SoCOutputSchema,
  SoCStatsOutputSchema,
  SoCsOutputSchema,
} from '@/schemas/soc'
import {
  createTRPCRouter,
  manageDevicesProcedure,
  publicProcedure,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { SoCsRepository } from '@/server/repositories/socs.repository'

export const socsRouter = createTRPCRouter({
  get: publicProcedure
    .input(GetSoCsSchema)
    .output(SoCsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new SoCsRepository(ctx.prisma)
      return repository.list(input ?? {})
    }),

  options: publicProcedure
    .input(GetSoCOptionsSchema)
    .output(SoCOptionsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new SoCsRepository(ctx.prisma)
      return repository.options(input ?? {})
    }),

  byId: publicProcedure
    .input(GetSoCByIdSchema)
    .output(SoCOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new SoCsRepository(ctx.prisma)
      const soc = await repository.byId(input.id)
      return soc ?? ResourceError.soc.notFound()
    }),

  getByIds: publicProcedure
    .input(GetSoCsByIdsSchema)
    .output(SoCOptionListOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new SoCsRepository(ctx.prisma)
      return await repository.listByIds(input.ids)
    }),

  create: manageDevicesProcedure
    .input(CreateSoCSchema)
    .output(EntityIdOutputSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new SoCsRepository(ctx.prisma)
      return repository.create(input)
    }),

  update: manageDevicesProcedure
    .input(UpdateSoCSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new SoCsRepository(ctx.prisma)
      const { id, ...data } = input
      await repository.update(id, data)
      return createMutationSuccess()
    }),

  delete: manageDevicesProcedure
    .input(DeleteSoCSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new SoCsRepository(ctx.prisma)
      await repository.delete(input.id)
      return createMutationSuccess()
    }),

  getManufacturers: publicProcedure.output(SoCManufacturersOutputSchema).query(async ({ ctx }) => {
    const repository = new SoCsRepository(ctx.prisma)
    return repository.listManufacturers()
  }),

  stats: viewStatisticsProcedure
    .output(SoCStatsOutputSchema)
    .query(({ ctx }) => new SoCsRepository(ctx.prisma).stats()),
})
