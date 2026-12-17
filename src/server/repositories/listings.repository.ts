import { buildReportAuthorVisibilityFilter } from '@/server/utils/query-builders'
import { ApprovalStatus, type Prisma, type Role } from '@orm/client'
import { BaseRepository } from './base.repository'

export class ListingsRepository extends BaseRepository {
  static readonly includes = {
    forCompatibilityScoring: {
      game: {
        include: { system: { select: { id: true, name: true, key: true, tgdbPlatformId: true } } },
      },
      emulator: { select: { id: true, name: true, logo: true } },
      performance: { select: { id: true, label: true, rank: true, description: true } },
      author: { select: { id: true, trustScore: true } },
      developerVerifications: { include: { developer: { select: { id: true, name: true } } } },
    } satisfies Prisma.ListingInclude,
  } as const

  async getDeviceCompatibilityData(
    deviceId: string,
    options?: {
      systemIds?: string[]
      userRole?: Role
    },
  ) {
    const where: Prisma.ListingWhereInput = {
      deviceId,
      status: ApprovalStatus.APPROVED,
    }

    if (options?.systemIds && options.systemIds.length > 0) {
      where.game = { systemId: { in: options.systemIds } }
    }

    const authorVisibility = buildReportAuthorVisibilityFilter(options?.userRole)
    where.AND = [
      authorVisibility ?? { OR: [{ authorId: null }, { author: { trustScore: { gte: 0 } } }] },
    ]

    return this.prisma.listing.findMany({
      where,
      include: ListingsRepository.includes.forCompatibilityScoring,
      orderBy: { createdAt: 'desc' },
    })
  }

  async getSocCompatibilityData(
    socId: string,
    excludeDeviceId: string,
    options?: {
      systemIds?: string[]
      userRole?: Role
    },
  ) {
    const where: Prisma.ListingWhereInput = {
      status: ApprovalStatus.APPROVED,
      device: {
        socId,
        id: { not: excludeDeviceId },
      },
    }

    if (options?.systemIds && options.systemIds.length > 0) {
      where.game = { systemId: { in: options.systemIds } }
    }

    const authorVisibility = buildReportAuthorVisibilityFilter(options?.userRole)
    where.AND = [
      authorVisibility ?? { OR: [{ authorId: null }, { author: { trustScore: { gte: 0 } } }] },
    ]

    return this.prisma.listing.findMany({
      where,
      include: ListingsRepository.includes.forCompatibilityScoring,
      orderBy: { createdAt: 'desc' },
    })
  }
}
