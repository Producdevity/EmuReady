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
import { ApprovalStatus } from '@orm/client'

export const mobileGeneralRouter = createMobileTRPCRouter({
  /**
   * Get app statistics
   */
  stats: mobilePublicProcedure.output(MobileStatsOutputSchema).query(async ({ ctx }) => {
    const [totalListings, totalPcListings, totalGames, totalDevices, totalEmulators, totalUsers] =
      await Promise.all([
        ctx.prisma.listing.count({ where: { status: ApprovalStatus.APPROVED } }),
        ctx.prisma.pcListing.count({
          where: { status: ApprovalStatus.APPROVED },
        }),
        ctx.prisma.game.count({ where: { status: ApprovalStatus.APPROVED } }),
        ctx.prisma.device.count(),
        ctx.prisma.emulator.count(),
        ctx.prisma.user.count(),
      ])

    return {
      totalListings,
      totalPcListings,
      totalReports: totalListings + totalPcListings,
      totalGames,
      totalDevices,
      totalEmulators,
      totalUsers,
    }
  }),

  /**
   * Get all systems
   */
  systems: mobilePublicProcedure.output(MobileSystemsOutputSchema).query(async ({ ctx }) => {
    return await ctx.prisma.system.findMany({
      select: { id: true, name: true, key: true, tgdbPlatformId: true },
      orderBy: { name: 'asc' },
    })
  }),

  /**
   * Get performance scales
   */
  performanceScales: mobilePublicProcedure
    .output(MobilePerformanceScalesOutputSchema)
    .query(async ({ ctx }) => {
      return await ctx.prisma.performanceScale.findMany({
        select: { id: true, label: true, rank: true },
        orderBy: { rank: 'asc' },
      })
    }),

  /**
   * Get search suggestions
   */
  searchSuggestions: mobilePublicProcedure
    .input(SearchSuggestionsSchema)
    .output(SearchSuggestionsOutputSchema)
    .query(async ({ ctx, input }) => {
      const { query, limit } = input

      // Calculate how many results to get from each category
      const perCategory = Math.ceil(limit / 3)

      const [games, devices, emulators] = await Promise.all([
        ctx.prisma.game.findMany({
          where: {
            status: ApprovalStatus.APPROVED,
            title: {
              contains: query,
              mode: 'insensitive',
            },
          },
          select: { id: true, title: true, system: { select: { name: true } } },
          take: perCategory,
        }),
        ctx.prisma.device.findMany({
          where: {
            OR: [
              {
                modelName: {
                  contains: query,
                  mode: 'insensitive',
                },
              },
              {
                brand: {
                  name: {
                    contains: query,
                    mode: 'insensitive',
                  },
                },
              },
            ],
          },
          select: {
            id: true,
            modelName: true,
            brand: { select: { name: true } },
          },
          take: perCategory,
        }),
        ctx.prisma.emulator.findMany({
          where: {
            name: {
              contains: query,
              mode: 'insensitive',
            },
          },
          select: { id: true, name: true },
          take: perCategory,
        }),
      ])

      const suggestions = [
        ...games.map((game) => ({
          id: game.id,
          title: game.title,
          type: 'game' as const,
          subtitle: game.system.name,
        })),
        ...devices.map((device) => ({
          id: device.id,
          title: device.modelName,
          type: 'device' as const,
          subtitle: device.brand.name,
        })),
        ...emulators.map((emulator) => ({
          id: emulator.id,
          title: emulator.name,
          type: 'emulator' as const,
        })),
      ]

      return suggestions.slice(0, limit)
    }),

  /**
   * Get trust levels (for mobile trust system integration)
   */
  trustLevels: mobilePublicProcedure.output(TrustLevelsOutputSchema).query(() => {
    return [...TRUST_LEVELS]
  }),
})
