import { AppError } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { type AdminCreateReleaseInput } from '@/schemas/releasesAdmin'
import { recordReleasePublished } from '@/server/notifications/events/broadcast-events'
import { ReleasesRepository } from '@/server/repositories/releases.repository'
import { deleteObject, putJson } from '@/server/services/r2.service'
import { type PrismaClient } from '@orm/client'

export function getReleaseStorage() {
  const bucket = process.env.R2_BUCKET
  const publicBase = process.env.R2_PUBLIC_BASE_URL
  if (!bucket || !publicBase) return AppError.internalError('R2 storage is not configured')
  return { bucket, publicBase }
}

function latestManifestKey(channel: string) {
  return `android/${channel}/latest.json`
}

interface LatestManifestInput {
  channel: string
  versionCode: number
  versionName: string
  fileKey: string
  fileSha256: string
  sizeBytes: number
  notesUrl?: string
}

export async function publishLatestManifest(input: LatestManifestInput) {
  const storage = getReleaseStorage()
  const key = latestManifestKey(input.channel)
  await putJson({
    bucket: storage.bucket,
    key,
    body: {
      channel: input.channel,
      versionCode: input.versionCode,
      versionName: input.versionName,
      apkUrl: `${storage.publicBase}/${input.fileKey}`,
      sha256: input.fileSha256,
      sizeBytes: input.sizeBytes,
      notesUrl: input.notesUrl,
    },
    cacheControl: 'public, max-age=60',
  })
  return { latestUrl: `${storage.publicBase}/${key}` }
}

export class ReleaseService {
  constructor(private readonly prisma: PrismaClient) {}

  // The stable-release notice is recorded in the same transaction as the release.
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

  // Storage failures are reported in the result: the record is already gone by then.
  async delete(id: string, options: { deleteFile: boolean }) {
    const repo = new ReleasesRepository(this.prisma)
    const release = await repo.findById(id)
    if (!release) return AppError.notFound('Release')

    const newest = await repo.latest(release.channel)
    const wasAdvertised = newest?.id === release.id

    await repo.delete(id)

    const latestRepublished = wasAdvertised ? await this.republishLatest(release.channel) : null
    const fileDeleted = options.deleteFile ? await this.deleteFile(release.fileKey) : false

    return { id, fileDeleted, latestRepublished }
  }

  // With no release left, latest.json is removed so clients are not pointed at a deleted APK.
  private async republishLatest(channel: string) {
    try {
      const next = await new ReleasesRepository(this.prisma).latest(channel)
      if (!next) {
        await deleteObject({
          bucket: getReleaseStorage().bucket,
          key: latestManifestKey(channel),
        })
        return true
      }
      await publishLatestManifest({
        channel: next.channel,
        versionCode: next.versionCode,
        versionName: next.versionName,
        fileKey: next.fileKey,
        fileSha256: next.fileSha256,
        sizeBytes: Number(next.sizeBytes),
      })
      return true
    } catch (error) {
      logger.error('Failed to republish latest.json after deleting a release', error, { channel })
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
