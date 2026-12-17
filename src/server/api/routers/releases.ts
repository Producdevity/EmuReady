import { env } from '@/lib/env'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import {
  GetLatestReleaseSchema,
  LatestReleaseOutputSchema,
  SignDownloadSchema,
} from '@/schemas/releases'
import { createTRPCRouter, publicProcedure, protectedProcedure } from '@/server/api/trpc'
import { EntitlementsRepository } from '@/server/repositories/entitlements.repository'
import { ReleasesRepository } from '@/server/repositories/releases.repository'
import { presignGetObject } from '@/server/services/r2.service'

export const releasesRouter = createTRPCRouter({
  latest: publicProcedure
    .input(GetLatestReleaseSchema)
    .output(LatestReleaseOutputSchema)
    .query(async ({ ctx, input }) => {
      if (!env.ENABLE_ANDROID_DOWNLOADS) return null

      const repo = new ReleasesRepository(ctx.prisma)
      // Try selected channel if provided; otherwise prefer stable, then beta
      const tryChannels = input?.channel ? [input.channel] : (['stable', 'beta'] as const)
      let latest: Awaited<ReturnType<typeof repo.latest>> | null = null
      for (const ch of tryChannels) {
        const found = await repo.latest(ch)
        if (found) {
          latest = found
          break
        }
      }
      if (!latest) return null

      const publicBase = process.env.R2_PUBLIC_BASE_URL
      return {
        channel: latest.channel,
        versionCode: latest.versionCode,
        versionName: latest.versionName,
        apkUrl: publicBase ? `${publicBase}/${latest.fileKey}` : env.ANDROID_LATEST_APK_URL,
        sha256: latest.fileSha256,
        sizeBytes: Number(latest.sizeBytes),
        id: latest.id,
      }
    }),

  // Records a download (and could issue a signed URL in the future)
  signDownload: protectedProcedure.input(SignDownloadSchema).mutation(async ({ ctx, input }) => {
    if (!env.ENABLE_ANDROID_DOWNLOADS) {
      return AppError.operationNotAllowed('Android downloads are disabled')
    }

    const entRepo = new EntitlementsRepository(ctx.prisma)
    const eligible = await entRepo.eligible(ctx.session.user.id)
    if (!eligible) return { url: env.ANDROID_LATEST_APK_URL }

    const release = await ctx.prisma.release.findUnique({ where: { id: input.releaseId } })
    if (!release) return { url: env.ANDROID_LATEST_APK_URL }

    await ctx.prisma.download.create({
      data: {
        userId: ctx.session.user.id,
        releaseId: release.id,
        ip: ctx.headers?.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
        userAgent: ctx.headers?.get('user-agent') ?? null,
      },
    })
    try {
      const bucket = process.env.R2_BUCKET
      if (!bucket) throw new Error('R2_BUCKET missing')
      const { url } = await presignGetObject({ bucket, key: release.fileKey, expiresIn: 900 })
      return { url }
    } catch (error) {
      logger.error('Failed to presign the release download, using the public URL', error, {
        releaseId: release.id,
      })
      const publicBase = process.env.R2_PUBLIC_BASE_URL
      const url = publicBase ? `${publicBase}/${release.fileKey}` : env.ANDROID_LATEST_APK_URL
      return { url }
    }
  }),
})
