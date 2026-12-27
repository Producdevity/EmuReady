import { reportViewer } from '@/features/reports/server/report-visibility.policy'
import { DeviceCompatibilityResponseSchema, GetDeviceCompatibilitySchema } from '@/schemas/mobile'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'
import { getDeviceCompatibility } from '@/server/services/catalog.service'

/**
 * Catalog Router for RetroCatalog Integration
 *
 * Provides device compatibility scores aggregated by system.
 * Used by RetroCatalog (retrocatalog.com) to display EmuReady compatibility data.
 */
export const mobileCatalogRouter = createMobileTRPCRouter({
  /**
   * Get device compatibility scores by system
   *
   * Returns aggregated compatibility scores (0-100) for each system tested on a device.
   * Scores are calculated from:
   * - Performance ratings from authors
   * - Community votes: a report with upvotes counts more, one with downvotes less
   * - Developer verifications
   *
   * Results are cached for 15 minutes to reduce server load.
   */
  getDeviceCompatibility: mobilePublicProcedure
    .input(GetDeviceCompatibilitySchema)
    .output(DeviceCompatibilityResponseSchema)
    .query(async ({ ctx, input }) => {
      return getDeviceCompatibility(input, {
        prisma: ctx.prisma,
        viewer: reportViewer(ctx.session),
      })
    }),
})
