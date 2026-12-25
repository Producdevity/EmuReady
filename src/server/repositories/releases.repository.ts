import { AppError } from '@/lib/errors'
import { Prisma } from '@orm/client'
import { BaseRepository } from './base.repository'
import type { AdminListReleasesInput } from '@/schemas/releasesAdmin'

export class ReleasesRepository extends BaseRepository {
  static readonly includes = {
    minimal: {} satisfies Prisma.ReleaseInclude,
  } as const

  async create(data: {
    channel: string
    versionCode: number
    versionName: string
    fileKey: string
    fileSha256: string
    sizeBytes: bigint | number
    notes?: string | null
  }) {
    await this.assertIsNew(data)

    return this.handleDatabaseOperation(
      () =>
        this.prisma.release.create({
          data: {
            channel: data.channel,
            versionCode: data.versionCode,
            versionName: data.versionName,
            fileKey: data.fileKey,
            fileSha256: data.fileSha256,
            sizeBytes: typeof data.sizeBytes === 'number' ? BigInt(data.sizeBytes) : data.sizeBytes,
            notes: data.notes ?? null,
          },
          include: ReleasesRepository.includes.minimal,
        }),
      'Release',
    )
  }

  async assertIsNew(release: { channel: string; versionCode: number }) {
    const existing = await this.prisma.release.findFirst({
      where: { channel: release.channel, versionCode: release.versionCode },
      select: { id: true },
    })
    if (existing) AppError.conflict('Release with this channel and versionCode already exists')
  }

  async findById(id: string) {
    return this.prisma.release.findUnique({ where: { id } })
  }

  async recordDownload(data: {
    userId: string
    releaseId: string
    ip: string | null
    userAgent: string | null
  }) {
    await this.prisma.download.create({ data })
  }

  async latest(channel: string) {
    return this.prisma.release.findFirst({
      where: { channel },
      orderBy: [{ versionCode: Prisma.SortOrder.desc }, { createdAt: Prisma.SortOrder.desc }],
    })
  }

  async list(input: AdminListReleasesInput) {
    return this.prisma.release.findMany({
      where: { channel: input.channel },
      orderBy: [{ versionCode: Prisma.SortOrder.desc }, { createdAt: Prisma.SortOrder.desc }],
      take: input.limit,
      include: ReleasesRepository.includes.minimal,
    })
  }

  async delete(id: string) {
    return this.handleDatabaseOperation(
      () => this.prisma.release.delete({ where: { id } }),
      'Release',
    )
  }
}
