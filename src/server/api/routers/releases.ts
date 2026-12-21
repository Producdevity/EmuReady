import {
  GetLatestReleaseSchema,
  LatestReleaseOutputSchema,
  SignDownloadSchema,
} from '@/schemas/releases'
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/api/trpc'
import { createReleaseService } from '@/server/services/release.service'

export const releasesRouter = createTRPCRouter({
  latest: publicProcedure
    .input(GetLatestReleaseSchema)
    .output(LatestReleaseOutputSchema)
    .query(({ ctx, input }) => createReleaseService(ctx.prisma).latest(input.channel)),

  signDownload: protectedProcedure.input(SignDownloadSchema).mutation(async ({ ctx, input }) => ({
    url: await createReleaseService(ctx.prisma).downloadUrl(
      ctx.session.user.id,
      input.releaseId,
      ctx.headers,
    ),
  })),
})
