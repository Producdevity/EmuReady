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
import { discovery } from '@/server/api/reports-composition'

export const mobileGeneralRouter = createMobileTRPCRouter({
  stats: mobilePublicProcedure
    .output(MobileStatsOutputSchema)
    .query(({ ctx }) => discovery(ctx.prisma).stats(ctx.session?.user?.showNsfw)),

  systems: mobilePublicProcedure
    .output(MobileSystemsOutputSchema)
    .query(({ ctx }) => discovery(ctx.prisma).systems()),

  performanceScales: mobilePublicProcedure
    .output(MobilePerformanceScalesOutputSchema)
    .query(({ ctx }) => discovery(ctx.prisma).performanceScales()),

  searchSuggestions: mobilePublicProcedure
    .input(SearchSuggestionsSchema)
    .output(SearchSuggestionsOutputSchema)
    .query(({ ctx, input }) =>
      discovery(ctx.prisma).searchSuggestions(
        input.query,
        input.limit,
        ctx.session?.user.showNsfw ?? false,
      ),
    ),

  trustLevels: mobilePublicProcedure.output(TrustLevelsOutputSchema).query(() => {
    return [...TRUST_LEVELS]
  }),
})
