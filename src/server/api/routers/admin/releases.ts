import {
  AdminCreateReleaseOutputSchema,
  AdminCreateReleaseSchema,
  AdminListReleasesSchema,
  AdminGetUploadUrlSchema,
  AdminPublishLatestSchema,
  AdminDeleteReleaseSchema,
  AdminDeleteReleaseOutputSchema,
  AdminPublishLatestOutputSchema,
  AdminUploadUrlOutputSchema,
} from '@/schemas/releasesAdmin'
import { createTRPCRouter, adminProcedure } from '@/server/api/trpc'
import { ReleasesRepository } from '@/server/repositories/releases.repository'
import { presignPutObject } from '@/server/services/r2.service'
import { createReleaseService, getReleaseStorage } from '@/server/services/release.service'

export const adminReleasesRouter = createTRPCRouter({
  getUploadUrl: adminProcedure
    .input(AdminGetUploadUrlSchema)
    .output(AdminUploadUrlOutputSchema)
    .mutation(async ({ input }) => {
      const storage = getReleaseStorage()
      const baseName = input.fileName || `emuready_${input.versionName}.apk`
      const key = `android/${input.channel}/${baseName}`
      const { url } = await presignPutObject({
        bucket: storage.bucket,
        key,
        contentType: 'application/vnd.android.package-archive',
      })
      return { key, url }
    }),
  create: adminProcedure
    .input(AdminCreateReleaseSchema)
    .output(AdminCreateReleaseOutputSchema)
    .mutation(async ({ ctx, input }) =>
      createReleaseService(ctx.prisma).create(ctx.session.user.id, input),
    ),

  list: adminProcedure.input(AdminListReleasesSchema).query(async ({ ctx, input }) => {
    const repo = new ReleasesRepository(ctx.prisma)
    return repo.list({ channel: input.channel, limit: input.limit })
  }),

  publishLatest: adminProcedure
    .input(AdminPublishLatestSchema)
    .output(AdminPublishLatestOutputSchema)
    .mutation(async ({ ctx, input }) => createReleaseService(ctx.prisma).publishLatest(input.id)),

  delete: adminProcedure
    .input(AdminDeleteReleaseSchema)
    .output(AdminDeleteReleaseOutputSchema)
    .mutation(async ({ ctx, input }) =>
      createReleaseService(ctx.prisma).delete(input.id, { deleteFile: input.deleteFile }),
    ),
})
