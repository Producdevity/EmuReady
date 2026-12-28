import { getReleases } from '@/features/emulators/releases/server/release-catalog'
import {
  ReleaseQuerySchema,
  ReleaseResultSchema,
} from '@/features/emulators/releases/shared/release.schemas'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'

export const mobileReleasesRouter = createMobileTRPCRouter({
  /** Published GitHub releases for a supported project, by page, latest stable or tag. */
  get: mobilePublicProcedure
    .input(ReleaseQuerySchema)
    .output(ReleaseResultSchema)
    .query(({ input }) => getReleases(input)),
})
