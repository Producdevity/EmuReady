import { AppError, ResourceError } from '@/lib/errors'
import {
  createMutationSuccess,
  EntityIdOutputSchema,
  MutationSuccessSchema,
} from '@/schemas/common'
import {
  CreateEmulatorSchema,
  DeleteEmulatorSchema,
  EmulatorOutputSchema,
  EmulatorsOutputSchema,
  EmulatorStatsOutputSchema,
  GetEmulatorByIdSchema,
  GetEmulatorsSchema,
  GetVerifiedDevelopersForEmulatorSchema,
  TrendingEmulatorsOutputSchema,
  UpdateEmulatorSchema,
  UpdateSupportedSystemsSchema,
  VerifiedDeveloperStatusOutputSchema,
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
import { EmulatorsRepository } from '@/server/repositories/emulators.repository'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm'

export const emulatorsRouter = createTRPCRouter({
  stats: viewStatisticsProcedure.output(EmulatorStatsOutputSchema).query(async ({ ctx }) => {
    const repository = new EmulatorsRepository(ctx.prisma)
    return repository.stats()
  }),

  trending: publicProcedure.output(TrendingEmulatorsOutputSchema).query(async ({ ctx }) => {
    const repository = new EmulatorsRepository(ctx.prisma)
    return repository.getTrending(8)
  }),

  get: publicProcedure
    .input(GetEmulatorsSchema)
    .output(EmulatorsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new EmulatorsRepository(ctx.prisma)
      return repository.list({
        search: input?.search,
        systemId: input?.systemId,
        hasPcReports: input?.hasPcReports,
        limit: input?.limit,
        offset: input?.offset,
        page: input?.page,
        sortField: input?.sortField,
        sortDirection: input?.sortDirection,
      })
    }),

  byId: publicProcedure
    .input(GetEmulatorByIdSchema)
    .output(EmulatorOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new EmulatorsRepository(ctx.prisma)
      const emulator = await repository.byId(input.id)

      return emulator ?? ResourceError.emulator.notFound()
    }),

  getForAdmin: accessAdminPanelProcedure
    .input(GetEmulatorsSchema)
    .output(EmulatorsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new EmulatorsRepository(ctx.prisma)
      return repository.list({
        search: input?.search,
        systemId: input?.systemId,
        searchNameOnly: true,
        limit: input?.limit,
        offset: input?.offset,
        page: input?.page,
        sortField: input?.sortField && input.sortDirection ? input.sortField : undefined,
        sortDirection: input?.sortDirection,
        verifiedDeveloperId:
          ctx.session.user.role === Role.DEVELOPER ? ctx.session.user.id : undefined,
      })
    }),

  getVerifiedDeveloper: protectedProcedure
    .input(GetVerifiedDevelopersForEmulatorSchema)
    .output(VerifiedDeveloperStatusOutputSchema)
    .query(({ ctx, input }) =>
      ctx.prisma.verifiedDeveloper.findUnique({
        where: {
          userId_emulatorId: {
            userId: ctx.session.user.id,
            emulatorId: input.emulatorId,
          },
        },
        select: { id: true },
      }),
    ),

  create: manageEmulatorsProcedure
    .input(CreateEmulatorSchema)
    .output(EntityIdOutputSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new EmulatorsRepository(ctx.prisma)

      const exists = await repository.existsByName(input.name)
      if (exists) return ResourceError.emulator.alreadyExists(input.name)

      return repository.create(input)
    }),

  update: manageEmulatorsProcedure
    .input(UpdateEmulatorSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      // For developers, verify they can manage this emulator
      if (!hasRolePermission(ctx.session.user.role, Role.MODERATOR)) {
        const verifiedDeveloper = await ctx.prisma.verifiedDeveloper.findUnique({
          where: {
            userId_emulatorId: {
              userId: ctx.session.user.id,
              emulatorId: input.id,
            },
          },
        })

        if (!verifiedDeveloper) {
          return ResourceError.emulator.canOnlyManageVerified()
        }
      }

      const repository = new EmulatorsRepository(ctx.prisma)
      const { id, ...data } = input
      await repository.update(id, data)
      return createMutationSuccess()
    }),

  delete: manageEmulatorsProcedure
    .input(DeleteEmulatorSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      // Developers or Moderators can NEVER delete emulators
      if (!hasRolePermission(ctx.session.user.role, Role.ADMIN)) {
        return ResourceError.emulator.requiresPermissionToDelete()
      }

      const repository = new EmulatorsRepository(ctx.prisma)

      // Check if emulator is used in any listings
      const listingsCount = await ctx.prisma.listing.count({ where: { emulatorId: input.id } })

      if (listingsCount > 0) return ResourceError.emulator.inUse(listingsCount)

      await repository.delete(input.id)
      return createMutationSuccess()
    }),

  updateSupportedSystems: superAdminProcedure
    .input(UpdateSupportedSystemsSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repository = new EmulatorsRepository(ctx.prisma)

      const emulator = await repository.byId(input.emulatorId)
      if (!emulator) return ResourceError.emulator.notFound()

      const systems = await ctx.prisma.system.findMany({
        where: { id: { in: input.systemIds } },
        select: { id: true },
      })

      if (systems.length !== input.systemIds.length) {
        const foundSystemIds = new Set(systems.map((system) => system.id))
        const invalidIds = input.systemIds.filter((id) => !foundSystemIds.has(id))
        return AppError.badRequest(`One or more system IDs are invalid: ${invalidIds.join(', ')}.`)
      }

      await repository.updateSupportedSystems(input.emulatorId, input.systemIds)

      return createMutationSuccess()
    }),
})
