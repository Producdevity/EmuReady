import { getGitHubReleases } from '@/features/github-releases/server/release-catalog'
import {
  GitHubReleaseQuerySchema,
  GitHubReleaseResultSchema,
} from '@/features/github-releases/shared/github-release.schemas'
import { createMobileTRPCRouter, mobilePublicProcedure } from '@/server/api/mobileContext'

export const mobileGitHubReleasesRouter = createMobileTRPCRouter({
  /** Published releases of a supported emulator or driver project: one page, the latest stable release or one tag. */
  get: mobilePublicProcedure
    .input(GitHubReleaseQuerySchema)
    .output(GitHubReleaseResultSchema)
    .query(({ input }) => getGitHubReleases(input)),
})
