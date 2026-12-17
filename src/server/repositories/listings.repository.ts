import { buildReportAuthorVisibilityFilter } from '@/server/utils/query-builders'
import { ApprovalStatus, type Prisma, type Role } from '@orm/client'
import { BaseRepository } from './base.repository'

/** Approved Handheld Reports for the catalog compatibility scores. */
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

  /**
   * Fetches device compatibility data for catalog integration (RetroCatalog)
   * Returns all approved listings for a device with complete scoring metadata
   *
   * @param deviceId - Device UUID to fetch compatibility data for
   * @param options - Additional query options
   * @param options.systemIds - Filter results to specific system IDs
   * @param options.userRole - User role for shadow ban filtering
   * @returns Listings with all data needed for compatibility scoring
   */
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

    // Apply system filter if provided
    if (options?.systemIds && options.systemIds.length > 0) {
      where.game = { systemId: { in: options.systemIds } }
    }

    // Apply shadow ban filtering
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

  /**
   * Get compatibility data for all devices with a specific SoC
   * Used for SoC fallback when device-specific data is insufficient
   *
   * @param socId - SoC UUID to fetch listings for
   * @param excludeDeviceId - Device ID to exclude (to avoid duplicate data)
   * @param options - Additional query options
   * @param options.systemIds - Filter results to specific system IDs
   * @param options.userRole - User role for shadow ban filtering
   * @returns Listings from other devices with the same SoC
   */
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

    // Apply system filter if provided
    if (options?.systemIds && options.systemIds.length > 0) {
      where.game = { systemId: { in: options.systemIds } }
    }

    // Apply shadow ban filtering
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
