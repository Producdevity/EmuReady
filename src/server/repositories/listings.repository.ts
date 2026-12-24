import {
  reportAuthorVisibilityWhere,
  type ReportViewer,
} from '@/features/reports/server/report-visibility.policy'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { ApprovalStatus, Prisma } from '@orm/client'
import { BaseRepository } from './base.repository'

interface CompatibilityFilter {
  systemIds?: string[]
  viewer: ReportViewer
}

function compatibilityWhere(
  hardware: Prisma.ListingWhereInput,
  filter: CompatibilityFilter,
): Prisma.ListingWhereInput {
  return {
    ...hardware,
    ...NOT_DELETED,
    status: ApprovalStatus.APPROVED,
    ...(filter.systemIds?.length ? { game: { systemId: { in: filter.systemIds } } } : {}),
    ...reportAuthorVisibilityWhere(filter.viewer),
  }
}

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

  async getDeviceCompatibilityData(deviceId: string, filter: CompatibilityFilter) {
    return this.prisma.listing.findMany({
      where: compatibilityWhere({ deviceId }, filter),
      include: ListingsRepository.includes.forCompatibilityScoring,
      orderBy: { createdAt: Prisma.SortOrder.desc },
    })
  }

  async getSocCompatibilityData(
    socId: string,
    excludeDeviceId: string,
    filter: CompatibilityFilter,
  ) {
    return this.prisma.listing.findMany({
      where: compatibilityWhere({ device: { socId, id: { not: excludeDeviceId } } }, filter),
      include: ListingsRepository.includes.forCompatibilityScoring,
      orderBy: { createdAt: Prisma.SortOrder.desc },
    })
  }
}
