import { MobileEmulatorOutputSchema, MobileEmulatorsOutputSchema } from '@/schemas/emulator'
import { GetEmulatorByIdSchema, GetEmulatorsSchema } from '@/schemas/mobile'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'
import { EmulatorsRepository } from '@/server/repositories/emulators.repository'
import { Prisma } from '@orm/client'

export const mobileEmulatorsRouter = createMobileTRPCRouter({
  /**
   * Get emulators with search and filtering
   */
  get: mobilePublicProcedure
    .input(GetEmulatorsSchema)
    .output(MobileEmulatorsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new EmulatorsRepository(ctx.prisma)
      const { emulators } = await repository.list(
        {
          search: input.search,
          systemId: input.systemId,
          limit: input.limit,
          sortField: 'listingCount',
          sortDirection: Prisma.SortOrder.desc,
          showNsfw: ctx.session?.user?.showNsfw,
        },
        { minimal: true },
      )

      return emulators
    }),

  /**
   * Get emulator by ID
   */
  byId: mobilePublicProcedure
    .input(GetEmulatorByIdSchema)
    .output(MobileEmulatorOutputSchema)
    .query(async ({ ctx, input }) => {
      const repository = new EmulatorsRepository(ctx.prisma)
      return repository.byId(input.id, {
        minimal: true,
        showNsfw: ctx.session?.user?.showNsfw,
      })
    }),
})
