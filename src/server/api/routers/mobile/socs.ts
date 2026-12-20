import { createSocSearchService } from '@/features/hardware/soc/server/soc-search.service'
import { GetSoCsSchema, GetSoCByIdSchema, MobileSoCsOutputSchema, SoCSchema } from '@/schemas/soc'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'

export const mobileSocsRouter = createMobileTRPCRouter({
  /**
   * Get SoCs with search, filtering, and pagination
   */
  get: mobilePublicProcedure
    .input(GetSoCsSchema)
    .output(MobileSoCsOutputSchema)
    .query(({ ctx, input }) => createSocSearchService(ctx.prisma).list(input)),

  /**
   * Get SoC by ID
   */
  getById: mobilePublicProcedure
    .input(GetSoCByIdSchema)
    .output(SoCSchema)
    .query(({ ctx, input }) => createSocSearchService(ctx.prisma).byId(input.id)),
})
