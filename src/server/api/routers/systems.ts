import { ResourceError } from '@/lib/errors'
import {
  createMutationSuccess,
  EntityIdOutputSchema,
  MutationSuccessSchema,
} from '@/schemas/common'
import {
  GetSystemsSchema,
  GetSystemByIdSchema,
  CreateSystemSchema,
  UpdateSystemSchema,
  DeleteSystemSchema,
  SystemOutputSchema,
  SystemsOutputSchema,
  SystemStatsOutputSchema,
} from '@/schemas/system'
import {
  createTRPCRouter,
  publicProcedure,
  manageSystemsProcedure,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { SystemsRepository } from '@/server/repositories/systems.repository'

export const systemsRouter = createTRPCRouter({
  get: publicProcedure
    .input(GetSystemsSchema)
    .output(SystemsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new SystemsRepository(ctx.prisma)
      return repository.list(input ?? {})
    }),

  byId: publicProcedure
    .input(GetSystemByIdSchema)
    .output(SystemOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new SystemsRepository(ctx.prisma)
      const system = await repository.byIdWithApprovedGames(input.id)
      return system ?? ResourceError.system.notFound()
    }),

  create: manageSystemsProcedure
    .input(CreateSystemSchema)
    .output(EntityIdOutputSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new SystemsRepository(ctx.prisma)
      return repository.create(input)
    }),

  update: manageSystemsProcedure
    .input(UpdateSystemSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new SystemsRepository(ctx.prisma)
      const { id, ...data } = input
      await repository.update(id, data)
      return createMutationSuccess()
    }),

  delete: manageSystemsProcedure
    .input(DeleteSystemSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new SystemsRepository(ctx.prisma)
      await repository.delete(input.id)
      return createMutationSuccess()
    }),

  stats: viewStatisticsProcedure.output(SystemStatsOutputSchema).query(async ({ ctx }) => {
    const repository = new SystemsRepository(ctx.prisma)
    return repository.stats()
  }),
})
