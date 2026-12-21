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
import { createReleaseService } from '@/server/services/release.service'

export const adminReleasesRouter = createTRPCRouter({
  getUploadUrl: adminProcedure
    .input(AdminGetUploadUrlSchema)
    .output(AdminUploadUrlOutputSchema)
    .mutation(({ ctx, input }) => createReleaseService(ctx.prisma).uploadUrl(input)),

  create: adminProcedure
    .input(AdminCreateReleaseSchema)
    .output(AdminCreateReleaseOutputSchema)
    .mutation(({ ctx, input }) =>
      createReleaseService(ctx.prisma).create(ctx.session.user.id, input),
    ),

  list: adminProcedure
    .input(AdminListReleasesSchema)
    .query(({ ctx, input }) => new ReleasesRepository(ctx.prisma).list(input)),

  publishLatest: adminProcedure
    .input(AdminPublishLatestSchema)
    .output(AdminPublishLatestOutputSchema)
    .mutation(({ ctx, input }) => createReleaseService(ctx.prisma).publishLatest(input.id)),

  delete: adminProcedure
    .input(AdminDeleteReleaseSchema)
    .output(AdminDeleteReleaseOutputSchema)
    .mutation(({ ctx, input }) =>
      createReleaseService(ctx.prisma).delete(input.id, { deleteFile: input.deleteFile }),
    ),
})
