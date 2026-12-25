import { ResourceError } from '@/lib/errors'
import {
  createMutationSuccess,
  EntityIdOutputSchema,
  MutationSuccessSchema,
} from '@/schemas/common'
import {
  CreateEmulatorSchema,
  DeleteEmulatorSchema,
  EmulatorOutputSchema,
  EmulatorReportCountsOutputSchema,
  EmulatorsOutputSchema,
  EmulatorStatsOutputSchema,
  GetEmulatorByIdSchema,
  GetEmulatorsSchema,
  GetVerifiedDevelopersForEmulatorSchema,
  TrendingEmulatorsOutputSchema,
  VerifiedDeveloperStatusOutputSchema,
  UpdateEmulatorSchema,
  UpdateSupportedSystemsSchema,
} from '@/schemas/emulator'
import {
  createTRPCRouter,
  accessAdminPanelProcedure,
  manageEmulatorsProcedure,
  protectedProcedure,
  publicProcedure,
  superAdminProcedure,
  viewStatisticsProcedure,
} from '@/server/api/trpc'
import { refreshHardwareCatalog } from '@/server/cache/invalidation'
import { EmulatorsRepository } from '@/server/repositories/emulators.repository'
import { VerifiedDeveloperRepository } from '@/server/repositories/verified-developers.repository'
import { createEmulatorService } from '@/server/services/emulator.service'
import { Role } from '@orm'

export const emulatorsRouter = createTRPCRouter({
  stats: viewStatisticsProcedure.output(EmulatorStatsOutputSchema).query(async ({ ctx }) => {
    return new EmulatorsRepository(ctx.prisma).stats()
  }),

  trending: publicProcedure.output(TrendingEmulatorsOutputSchema).query(async ({ ctx }) => {
    return new EmulatorsRepository(ctx.prisma).getTrending(8)
  }),

  get: publicProcedure
    .input(GetEmulatorsSchema)
    .output(EmulatorsOutputSchema)
    .query(({ ctx, input }) =>
      new EmulatorsRepository(ctx.prisma).list({
        ...input,
        showNsfw: ctx.session?.user?.showNsfw,
      }),
    ),

  byId: publicProcedure
    .input(GetEmulatorByIdSchema)
    .output(EmulatorOutputSchema)
    .query(async ({ ctx, input }) => {
      const emulator = await new EmulatorsRepository(ctx.prisma).byId(input.id, {
        showNsfw: ctx.session?.user?.showNsfw,
      })

      return emulator ?? ResourceError.emulator.notFound()
    }),

  getForAdmin: accessAdminPanelProcedure
    .input(GetEmulatorsSchema)
    .output(EmulatorsOutputSchema)
    .query(async ({ ctx, input }) => {
      return new EmulatorsRepository(ctx.prisma).list({
        search: input.search,
        systemId: input.systemId,
        searchNameOnly: true,
        limit: input.limit,
        offset: input.offset,
        page: input.page,
        sortField: input.sortDirection ? input.sortField : undefined,
        sortDirection: input.sortDirection,
        showNsfw: ctx.session.user.showNsfw,
        verifiedDeveloperId:
          ctx.session.user.role === Role.DEVELOPER ? ctx.session.user.id : undefined,
      })
    }),

  getVerifiedDeveloper: protectedProcedure
    .input(GetVerifiedDevelopersForEmulatorSchema)
    .output(VerifiedDeveloperStatusOutputSchema)
    .query(({ ctx, input }) =>
      new VerifiedDeveloperRepository(ctx.prisma).isVerified(ctx.session.user.id, input.emulatorId),
    ),

  create: manageEmulatorsProcedure
    .input(CreateEmulatorSchema)
    .output(EntityIdOutputSchema)
    .mutation(async ({ ctx, input }) => {
      const created = await new EmulatorsRepository(ctx.prisma).create(input)
      refreshHardwareCatalog()
      return created
    }),

  update: manageEmulatorsProcedure
    .input(UpdateEmulatorSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await createEmulatorService(ctx.prisma).update(ctx.session.user, input)
      refreshHardwareCatalog()
      return createMutationSuccess()
    }),

  reportCounts: manageEmulatorsProcedure
    .input(GetEmulatorByIdSchema)
    .output(EmulatorReportCountsOutputSchema)
    .query(({ ctx, input }) => new EmulatorsRepository(ctx.prisma).reportCounts(input.id)),

  delete: manageEmulatorsProcedure
    .input(DeleteEmulatorSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await createEmulatorService(ctx.prisma).delete(ctx.session.user, input.id)
      refreshHardwareCatalog()
      return createMutationSuccess()
    }),

  updateSupportedSystems: superAdminProcedure
    .input(UpdateSupportedSystemsSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await createEmulatorService(ctx.prisma).updateSupportedSystems(input)
      refreshHardwareCatalog()
      return createMutationSuccess()
    }),
})
