import * as z from 'zod'
import { env } from '@/lib/env'
import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { type AdminCreateReleaseInput, type AdminGetUploadUrlSchema } from '@/schemas/releasesAdmin'
import { recordReleasePublished } from '@/server/notifications/events/broadcast-events'
import { EntitlementsRepository } from '@/server/repositories/entitlements.repository'
import { ReleasesRepository } from '@/server/repositories/releases.repository'
import {
  deleteObject,
  getJson,
  presignGetObject,
  presignPutObject,
  putJson,
} from '@/server/services/r2.service'
import { type PrismaClient, type Release } from '@orm/client'

const CHANNELS_BY_PREFERENCE = ['stable', 'beta']
const DOWNLOAD_URL_TTL_SECONDS = 900

function getReleaseStorage() {
  const bucket = process.env.R2_BUCKET
  const publicBase = process.env.R2_PUBLIC_BASE_URL
  if (!bucket || !publicBase) return AppError.internalError('R2 storage is not configured')
  return { bucket, publicBase }
}

function publicApkUrl(fileKey: string) {
  const publicBase = process.env.R2_PUBLIC_BASE_URL
  return publicBase ? `${publicBase}/${fileKey}` : env.ANDROID_LATEST_APK_URL
}

async function presignApkUrl(fileKey: string) {
  const bucket = process.env.R2_BUCKET
  if (!bucket) return AppError.internalError('R2_BUCKET missing')
  const { url } = await presignGetObject({
    bucket,
    key: fileKey,
    expiresIn: DOWNLOAD_URL_TTL_SECONDS,
  })
  return url
}

function latestManifestKey(channel: string) {
  return `android/${channel}/latest.json`
}

const PublishedManifestSchema = z.object({ apkUrl: z.string() })

type ReleaseRecord = Pick<
  Release,
  'channel' | 'versionCode' | 'versionName' | 'fileKey' | 'fileSha256' | 'sizeBytes'
>

async function publishLatestManifest(release: ReleaseRecord) {
  const storage = getReleaseStorage()
  const key = latestManifestKey(release.channel)
  await putJson({
    bucket: storage.bucket,
    key,
    body: {
      channel: release.channel,
      versionCode: release.versionCode,
      versionName: release.versionName,
      apkUrl: `${storage.publicBase}/${release.fileKey}`,
      sha256: release.fileSha256,
      sizeBytes: Number(release.sizeBytes),
    },
    cacheControl: 'public, max-age=60',
  })
  return { latestUrl: `${storage.publicBase}/${key}` }
}

class ReleaseService {
  constructor(private readonly prisma: PrismaClient) {}

  async latest(channel?: string) {
    if (!env.ENABLE_ANDROID_DOWNLOADS) return null

    const releases = new ReleasesRepository(this.prisma)
    for (const candidate of channel ? [channel] : CHANNELS_BY_PREFERENCE) {
      const release = await releases.latest(candidate)
      if (!release) continue
      return {
        id: release.id,
        channel: release.channel,
        versionCode: release.versionCode,
        versionName: release.versionName,
        apkUrl: publicApkUrl(release.fileKey),
        sha256: release.fileSha256,
        sizeBytes: Number(release.sizeBytes),
        createdAt: release.createdAt,
      }
    }
    return null
  }

  async downloadUrl(userId: string, releaseId: string, headers?: Headers) {
    if (!env.ENABLE_ANDROID_DOWNLOADS) {
      return AppError.operationNotAllowed('Android downloads are disabled')
    }
    if (!(await new EntitlementsRepository(this.prisma).eligible(userId))) {
      return env.ANDROID_LATEST_APK_URL
    }

    const releases = new ReleasesRepository(this.prisma)
    const release = await releases.findById(releaseId)
    if (!release) return env.ANDROID_LATEST_APK_URL

    await releases.recordDownload({
      userId,
      releaseId,
      ip: headers?.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
      userAgent: headers?.get('user-agent') ?? null,
    })
    try {
      return await presignApkUrl(release.fileKey)
    } catch (error) {
      logger.error('Failed to presign the release download, using the public URL', error, {
        releaseId,
      })
      return publicApkUrl(release.fileKey)
    }
  }

  async uploadUrl(input: z.output<typeof AdminGetUploadUrlSchema>) {
    const { bucket } = getReleaseStorage()
    await new ReleasesRepository(this.prisma).assertIsNew(input)
    const key = `android/${input.channel}/emuready_${input.versionName}_${input.versionCode}.apk`
    const { url } = await presignPutObject({
      bucket,
      key,
      contentType: 'application/vnd.android.package-archive',
    })
    return { key, url }
  }

  async create(actorId: string, input: AdminCreateReleaseInput) {
    return this.prisma.$transaction(async (tx) => {
      const release = await new ReleasesRepository(tx).create(input)
      if (input.channel === 'stable') {
        await recordReleasePublished(tx, {
          releaseId: release.id,
          versionName: input.versionName,
          actorId,
        })
      }
      return release
    })
  }

  async publishLatest(id: string) {
    const release = await new ReleasesRepository(this.prisma).findById(id)
    if (!release) return AppError.notFound('Release')
    return publishLatestManifest(release)
  }

  // Storage failures are reported in the result: the record is already gone by then.
  async delete(id: string, options: { deleteFile: boolean }) {
    const release = await new ReleasesRepository(this.prisma).findById(id)
    if (!release) return AppError.notFound('Release')

    await new ReleasesRepository(this.prisma).delete(id)

    const latestRepublished = await this.repairLatest(release)
    const fileDeleted = options.deleteFile ? await this.deleteFile(release.fileKey) : false

    return { id, fileDeleted, latestRepublished }
  }

  // Null when latest.json does not advertise the deleted release. With no release left in the
  // channel, latest.json is removed so clients are not pointed at a deleted APK.
  private async repairLatest(deleted: Pick<Release, 'channel' | 'fileKey'>) {
    try {
      const storage = getReleaseStorage()
      const key = latestManifestKey(deleted.channel)
      const published = PublishedManifestSchema.safeParse(
        await getJson({ bucket: storage.bucket, key }),
      )
      if (
        !published.success ||
        published.data.apkUrl !== `${storage.publicBase}/${deleted.fileKey}`
      ) {
        return null
      }

      const next = await new ReleasesRepository(this.prisma).latest(deleted.channel)
      if (next) await publishLatestManifest(next)
      else await deleteObject({ bucket: storage.bucket, key })
      return true
    } catch (error) {
      logger.error('Failed to update latest.json after deleting a release', error, {
        channel: deleted.channel,
      })
      return false
    }
  }

  private async deleteFile(fileKey: string) {
    try {
      await deleteObject({ bucket: getReleaseStorage().bucket, key: fileKey })
      return true
    } catch (error) {
      logger.error('Failed to delete a release file from R2', error, { fileKey })
      return false
    }
  }
}

export function createReleaseService(prisma: PrismaClient) {
  return new ReleaseService(prisma)
}
