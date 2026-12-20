import { createDiscoveryService } from '@/features/discovery/server/discovery.service'
import { TRUST_LEVELS } from '@/lib/trust/config'
import {
  MobileStatsOutputSchema,
  SearchSuggestionsOutputSchema,
  SearchSuggestionsSchema,
} from '@/schemas/mobile'
import { MobilePerformanceScalesOutputSchema } from '@/schemas/performanceScale'
import { MobileSystemsOutputSchema } from '@/schemas/system'
import { TrustLevelsOutputSchema } from '@/schemas/trust'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'

export const mobileGeneralRouter = createMobileTRPCRouter({
  /**
   * Get app statistics
   */
  stats: mobilePublicProcedure
    .output(MobileStatsOutputSchema)
    .query(({ ctx }) => createDiscoveryService(ctx.prisma).stats()),

  /**
   * Get all systems
   */
  systems: mobilePublicProcedure
    .output(MobileSystemsOutputSchema)
    .query(({ ctx }) => createDiscoveryService(ctx.prisma).systems()),

  /**
   * Get performance scales
   */
  performanceScales: mobilePublicProcedure
    .output(MobilePerformanceScalesOutputSchema)
    .query(({ ctx }) => createDiscoveryService(ctx.prisma).performanceScales()),

  /**
   * Get search suggestions
   */
  searchSuggestions: mobilePublicProcedure
    .input(SearchSuggestionsSchema)
    .output(SearchSuggestionsOutputSchema)
    .query(({ ctx, input }) =>
      createDiscoveryService(ctx.prisma).searchSuggestions(input.query, input.limit),
    ),

  /**
   * Get trust levels (for mobile trust system integration)
   */
  trustLevels: mobilePublicProcedure.output(TrustLevelsOutputSchema).query(() => {
    return [...TRUST_LEVELS]
  }),
})
