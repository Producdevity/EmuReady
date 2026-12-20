import { ResourceError } from '@/lib/errors'
import {
  createMutationSuccess,
  MutationSuccessSchema,
  NumericEntityIdOutputSchema,
} from '@/schemas/common'
import {
  GetPerformanceScalesSchema,
  GetPerformanceScaleByIdSchema,
  PerformanceScaleOutputSchema,
  PerformanceScaleStatsOutputSchema,
  PerformanceScalesOutputSchema,
  PerformanceScalesWithCountsOutputSchema,
  CreatePerformanceScaleSchema,
  UpdatePerformanceScaleSchema,
  DeletePerformanceScaleSchema,
} from '@/schemas/performanceScale'
import {
  createTRPCRouter,
  publicProcedure,
  manageSystemsProcedure,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { PerformanceScalesRepository } from '@/server/repositories/performance-scales.repository'

export const performanceScalesRouter = createTRPCRouter({
  stats: viewStatisticsProcedure
    .output(PerformanceScaleStatsOutputSchema)
    .query(({ ctx }) => new PerformanceScalesRepository(ctx.prisma).stats()),

  get: publicProcedure
    .input(GetPerformanceScalesSchema)
    .output(PerformanceScalesOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new PerformanceScalesRepository(ctx.prisma)
      return repository.list(input ?? {})
    }),

  getWithCounts: publicProcedure
    .input(GetPerformanceScalesSchema)
    .output(PerformanceScalesWithCountsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new PerformanceScalesRepository(ctx.prisma)
      return repository.listWithCounts(input ?? {})
    }),

  byId: publicProcedure
    .input(GetPerformanceScaleByIdSchema)
    .output(PerformanceScaleOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new PerformanceScalesRepository(ctx.prisma)
      const scale = await repository.byNumericId(input.id)
      return scale ? scale : ResourceError.performanceScale.notFound()
    }),

  create: manageSystemsProcedure
    .input(CreatePerformanceScaleSchema)
    .output(NumericEntityIdOutputSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new PerformanceScalesRepository(ctx.prisma)
      return repository.create(input)
    }),

  update: manageSystemsProcedure
    .input(UpdatePerformanceScaleSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new PerformanceScalesRepository(ctx.prisma)
      const { id, ...data } = input
      await repository.updateByNumericId(id, data)
      return createMutationSuccess()
    }),

  delete: manageSystemsProcedure
    .input(DeletePerformanceScaleSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new PerformanceScalesRepository(ctx.prisma)
      await repository.deleteByNumericIdWithReplacement(input.id, input.replacementId)
      return createMutationSuccess()
    }),
})
