import { PAGINATION } from '@/data/constants'
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { AppError, ResourceError } from '@/lib/errors'
import { canUserAutoApprove } from '@/lib/trust/service'
import { EMULATOR_VERSION_FIELD_NAME } from '@/schemas/submissionRisk'
import { recordReportPublished } from '@/server/notifications/events/report-events'
import { pruneHiddenCommentSubtrees } from '@/server/utils/comment-visibility'
import { computeVoteCounts } from '@/server/utils/moderator-info'
import { paginate, calculateOffset } from '@/server/utils/pagination'
import {
  buildNsfwFilter,
  buildArrayFilter,
  buildReportAuthorVisibilityFilter,
  buildApprovalStatusFilter,
} from '@/server/utils/query-builders'
import { andWhere, hiddenAuthorsWhere } from '@/server/utils/user-block-filters'
import { validateCustomFields } from '@/server/utils/validate-custom-fields'
import { roleIncludesRole } from '@/utils/permission-system'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { Prisma, ApprovalStatus, Role } from '@orm/client'
import { BaseRepository } from './base.repository'

export interface ListingFilters {
  // Common filters for both mobile and web
  gameId?: string
  systemIds?: string[]
  deviceIds?: string[]
  socIds?: string[]
  emulatorIds?: string[]
  performanceIds?: (number | string)[]
  search?: string

  // Pagination
  page?: number
  limit?: number
  offset?: number

  // Sorting
  sortField?: string
  sortDirection?: 'asc' | 'desc'

  // Web-specific filters
  approvalStatus?: ApprovalStatus
  myListings?: boolean
  authorId?: string

  // User context
  userId?: string
  userRole?: Role
  showNsfw?: boolean
}

export interface PendingListingsFilters {
  emulatorIds?: string[]
  search?: string | null
  page?: number
  limit?: number
  sortField?: string | null
  sortDirection?: 'asc' | 'desc' | null
}

export interface ListingRiskCandidate {
  id: string
  authorId: string | null
  author: { userBans: { reason: string }[] } | null
  customFieldValues: {
    value: unknown
    customFieldDefinition: {
      name: string
      label: string
    }
  }[]
}

/**
 * Repository for Listing data access operations.
 * Manages game compatibility reports with:
 * - Vote count tracking and Wilson score sorting
 * - Shadow ban filtering for content moderation
 * - Advanced search and filtering capabilities
 * - Mobile and web-optimized query methods
 */
export class ListingsRepository extends BaseRepository {
  protected readonly sortOrder: Prisma.SortOrder = Prisma.SortOrder.desc
  private readonly userBlocks = createUserBlockService(this.prisma)

  // Static query shapes for this repository
  static readonly includes = {
    minimal: {
      game: { select: { id: true, title: true } },
      emulator: { select: { id: true, name: true } },
      performance: true,
      author: { select: { id: true, name: true } },
    } satisfies Prisma.ListingInclude,

    default: {
      game: { select: { id: true, title: true, systemId: true } },
      device: { include: { brand: true, soc: true } },
      emulator: { select: { id: true, name: true, logo: true } },
      performance: true,
      author: { select: { id: true, name: true, profileImage: true } },
    } satisfies Prisma.ListingInclude,

    forList: {
      game: { include: { system: { select: { id: true, name: true, key: true } } } },
      device: { include: { brand: true, soc: true } },
      emulator: { select: { id: true, name: true, logo: true } },
      performance: { select: { id: true, label: true, rank: true, description: true } },
      author: { select: { id: true, name: true, profileImage: true } },
      _count: { select: { votes: true, comments: true } },
    } satisfies Prisma.ListingInclude,

    forById: {
      game: { include: { system: { select: { id: true, name: true, key: true } } } },
      device: { include: { brand: true, soc: true } },
      emulator: { include: { customFieldDefinitions: true } },
      performance: true,
      author: {
        select: {
          id: true,
          name: true,
          profileImage: true,
          verifiedDeveloperFor: { select: { emulatorId: true } },
        },
      },
      comments: { include: { user: { select: { id: true, name: true, profileImage: true } } } },
      customFieldValues: {
        include: {
          customFieldDefinition: {
            select: {
              id: true,
              type: true,
              label: true,
              name: true,
              options: true,
              defaultValue: true,
              rangeDecimals: true,
              rangeUnit: true,
              categoryId: true,
              categoryOrder: true,
              category: { select: { id: true, name: true, displayOrder: true } },
            },
          },
        },
      },
      developerVerifications: { include: { developer: { select: { id: true, name: true } } } },
      _count: { select: { votes: true, comments: true } },
    } satisfies Prisma.ListingInclude,

    forEmulatorConfig: {
      game: { include: { system: { select: { id: true, name: true, key: true } } } },
      emulator: { select: { id: true, name: true } },
      customFieldValues: {
        include: {
          customFieldDefinition: {
            select: {
              id: true,
              type: true,
              label: true,
              name: true,
              options: true,
              defaultValue: true,
              rangeDecimals: true,
              rangeUnit: true,
              categoryId: true,
              categoryOrder: true,
              category: { select: { id: true, name: true, displayOrder: true } },
            },
          },
        },
      },
    } satisfies Prisma.ListingInclude,

    forFeatured: {
      game: { include: { system: { select: { id: true, name: true, key: true } } } },
      device: { include: { brand: true, soc: true } },
      emulator: { select: { id: true, name: true, logo: true } },
      performance: true,
      author: { select: { id: true, name: true, profileImage: true } },
      _count: { select: { votes: true, comments: true } },
    } satisfies Prisma.ListingInclude,

    forHomeFeatured: {
      game: { include: { system: true } },
      device: { include: { brand: true } },
      emulator: true,
      performance: true,
      author: { select: { id: true, name: true } },
      developerVerifications: { include: { developer: { select: { id: true, name: true } } } },
      _count: { select: { votes: true, comments: true } },
    } satisfies Prisma.ListingInclude,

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
   * Build the where clause for listing queries
   * @param filters - Listing filter options including search, IDs, and user context
   * @returns Prisma where clause object
   */
  static buildListWhere(
    filters: ListingFilters,
    hiddenUserIds: readonly string[] = [],
  ): Prisma.ListingWhereInput {
    const where: Prisma.ListingWhereInput = {}
    let gameFilter: Prisma.GameWhereInput = {}

    // Basic filters
    if (filters.gameId) where.gameId = filters.gameId

    // Emulator and performance filters (simple array filters)
    const emulatorFilter = buildArrayFilter(filters.emulatorIds, 'emulatorId')
    if (emulatorFilter) Object.assign(where, emulatorFilter)

    // Handle performance IDs (ensure they're numbers)
    const numericPerformanceIds = filters.performanceIds?.map((id) =>
      typeof id === 'string' ? Number(id) : id,
    )
    const performanceFilter = buildArrayFilter(numericPerformanceIds, 'performanceId')
    if (performanceFilter) Object.assign(where, performanceFilter)

    // Handle device and SoC filters with OR logic (matching original implementation)
    const deviceSocConditions: Prisma.ListingWhereInput[] = []

    if (filters.deviceIds && filters.deviceIds.length > 0) {
      deviceSocConditions.push({ deviceId: { in: filters.deviceIds } })
    }

    if (filters.socIds && filters.socIds.length > 0) {
      deviceSocConditions.push({ device: { socId: { in: filters.socIds } } })
    }

    // Apply device/SoC OR conditions if any exist
    if (deviceSocConditions.length > 0) {
      if (deviceSocConditions.length === 1) {
        Object.assign(where, deviceSocConditions[0])
      } else {
        where.OR = deviceSocConditions
      }
    }

    // System filtering through game relationship
    if (filters.systemIds && filters.systemIds.length > 0) {
      gameFilter = { ...gameFilter, systemId: { in: filters.systemIds } }
    }

    // Build comprehensive search conditions with word-by-word matching
    if (filters.search) {
      const mode = Prisma.QueryMode.insensitive
      const searchWords = filters.search.trim().split(/\s+/)

      // For each word, create OR conditions across all searchable fields
      const wordFilters = searchWords.map((word) => ({
        OR: [
          { game: { title: { contains: word, mode } } },
          { notes: { contains: word, mode } },
          { device: { modelName: { contains: word, mode } } },
          { device: { brand: { name: { contains: word, mode } } } },
          { emulator: { name: { contains: word, mode } } },
        ],
      }))

      // All words must match (AND), but each word can match any field (OR)
      const searchFilter = wordFilters.length === 1 ? wordFilters[0] : { AND: wordFilters }

      // Combine search with existing OR conditions if present
      if (where.OR) {
        where.AND = [{ OR: where.OR }, searchFilter]
        delete where.OR
      } else {
        Object.assign(where, searchFilter)
      }
    }

    // Approval status (default to APPROVED for public access)
    const statusFilter = buildApprovalStatusFilter(
      filters.userRole,
      filters.userId,
      filters.approvalStatus,
      'authorId',
    )
    if (statusFilter) {
      if (Array.isArray(statusFilter)) {
        if (where.OR) {
          const existingAnd = Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []
          const existingOr = Array.isArray(where.OR) ? where.OR : [where.OR]

          where.AND = [...existingAnd, { OR: existingOr }, { OR: statusFilter }]
          delete where.OR
        } else {
          where.OR = statusFilter
        }
      } else {
        Object.assign(where, statusFilter)
      }
    }

    // NSFW filtering on games
    gameFilter = {
      ...gameFilter,
      status: ApprovalStatus.APPROVED,
      ...buildNsfwFilter(filters.showNsfw),
    }

    // Apply game filter if any conditions were added
    if (Object.keys(gameFilter).length > 0) where.game = gameFilter

    // Shadow ban filtering
    const authorVisibility = buildReportAuthorVisibilityFilter(filters.userRole, filters.userId)
    if (authorVisibility) {
      where.AND = [
        ...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []),
        authorVisibility,
      ]
    }

    // My listings filter
    if (filters.myListings && filters.userId) where.authorId = filters.userId
    if (filters.authorId) where.authorId = filters.authorId

    return andWhere(where, hiddenAuthorsWhere(hiddenUserIds))
  }

  /**
   * Get paginated listings with all related data
   */
  async list(filters: ListingFilters) {
    const limit = filters.limit || 20
    const offset = calculateOffset({ page: filters.page, offset: filters.offset }, limit)

    const hiddenUserIds = await this.userBlocks.hiddenUserIds(filters.userId)
    const where = ListingsRepository.buildListWhere(filters, hiddenUserIds)

    // Build order by clause - now includes native success rate sorting!
    const orderBy = this.buildOrderBy(filters.sortField, filters.sortDirection)

    const [listings, total] = await Promise.all([
      this.prisma.listing.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy,
        include: ListingsRepository.includes.forList,
      }),
      this.prisma.listing.count({ where }),
    ])

    // Get user votes for these listings if user is logged in
    const userVotes = filters.userId
      ? await this.prisma.vote.findMany({
          where: {
            userId: filters.userId,
            listingId: { in: listings.map((l) => l.id) },
          },
          select: { listingId: true, value: true },
        })
      : []

    const userVoteMap = new Map(userVotes.map((v) => [v.listingId, v.value]))

    // Add user vote info and use materialized stats
    // Compute verified developer flags for authors per emulator
    const verifiedPairs = listings.length
      ? await this.prisma.verifiedDeveloper.findMany({
          where: {
            OR: listings.flatMap((listing) =>
              listing.authorId
                ? [{ userId: listing.authorId, emulatorId: listing.emulatorId }]
                : [],
            ),
          },
          select: { userId: true, emulatorId: true },
        })
      : []
    const verifiedSet = new Set(verifiedPairs.map((v) => `${v.userId}_${v.emulatorId}`))

    const listingsWithStats = listings.map((listing) => {
      const upVotes = listing.upvoteCount
      const downVotes = listing.downvoteCount

      return {
        ...listing,
        upVotes,
        downVotes,
        totalVotes: listing.voteCount,
        successRate: calculateWilsonScore(upVotes, downVotes),
        userVote: userVoteMap.get(listing.id) ?? null,
        isVerifiedDeveloper: verifiedSet.has(`${listing.authorId}_${listing.emulatorId}`),
      }
    })

    const pagination = paginate({
      total: total,
      page: filters.page ?? Math.floor(offset / limit) + 1,
      limit: limit,
    })

    return {
      listings: listingsWithStats,
      pagination,
    }
  }

  /**
   * Get a single listing by ID with full details
   */
  async byId(id: string, userId?: string) {
    const listing = await this.prisma.listing.findUnique({
      where: { id },
      include: ListingsRepository.includes.forById,
    })

    if (!listing) return null

    // Get user vote if user is logged in
    const userVote = userId
      ? await this.prisma.vote.findUnique({
          where: { userId_listingId: { userId, listingId: listing.id } },
          select: { value: true },
        })
      : null

    // Use materialized stats
    const isVerifiedDeveloper =
      listing.author?.verifiedDeveloperFor.some((vd) => vd.emulatorId === listing.emulatorId) ||
      false

    const upVotes = listing.upvoteCount
    const downVotes = listing.downvoteCount

    return {
      ...listing,
      upVotes,
      downVotes,
      totalVotes: listing.voteCount,
      successRate: calculateWilsonScore(upVotes, downVotes),
      userVote: userVote?.value ?? null,
      isVerifiedDeveloper,
    }
  }

  async findForEmulatorConfig(id: string) {
    return this.prisma.listing.findUnique({
      where: { id },
      include: ListingsRepository.includes.forEmulatorConfig,
    })
  }

  /**
   * Get a single listing by ID with full details and optional access control.
   * When canSeeBannedUsers is false, hides listings from banned authors except the requester,
   * and hides REJECTED listings.
   */
  async byIdWithAccess(id: string, userId?: string, canSeeBannedUsers: boolean = false) {
    const authorVisibility = canSeeBannedUsers
      ? undefined
      : buildReportAuthorVisibilityFilter(null, userId)
    const where: Prisma.ListingWhereInput = {
      id,
      ...(canSeeBannedUsers
        ? {}
        : {
            NOT: { status: ApprovalStatus.REJECTED },
          }),
      ...(authorVisibility && { AND: [authorVisibility] }),
    }

    const listing = await this.prisma.listing.findFirst({
      where,
      include: ListingsRepository.includes.forById,
    })

    if (!listing) {
      const exists = await this.prisma.listing.count({ where: { id } })
      if (exists > 0) throw ResourceError.listing.notAccessible()
      throw ResourceError.listing.notFound()
    }

    await this.userBlocks.assertReportVisible(userId, listing.authorId)
    const hiddenUserIds = await this.userBlocks.hiddenUserIds(userId)

    const userVote = userId
      ? await this.prisma.vote.findUnique({
          where: { userId_listingId: { userId, listingId: listing.id } },
          select: { value: true },
        })
      : null

    const isVerifiedDeveloper =
      listing.author?.verifiedDeveloperFor.some((vd) => vd.emulatorId === listing.emulatorId) ||
      false

    const upVotes = listing.upvoteCount
    const downVotes = listing.downvoteCount

    return {
      ...listing,
      comments: pruneHiddenCommentSubtrees(listing.comments, hiddenUserIds),
      upVotes,
      downVotes,
      totalVotes: listing.voteCount,
      successRate: calculateWilsonScore(upVotes, downVotes),
      userVote: userVote?.value ?? null,
      isVerifiedDeveloper,
    }
  }

  async listVerifiedEmulatorIdsByUserId(userId: string): Promise<string[]> {
    const verifiedEmulators = await this.prisma.verifiedDeveloper.findMany({
      where: { userId },
      select: { emulatorId: true },
    })

    return verifiedEmulators.map((verifiedEmulator) => verifiedEmulator.emulatorId)
  }

  async getPendingListings(filters: PendingListingsFilters) {
    const page = filters.page ?? 1
    const limit = filters.limit ?? 20
    const where = this.buildPendingListingsWhere(filters)
    const orderBy = this.buildPendingListingsOrderBy(filters.sortField, filters.sortDirection)
    const offset = calculateOffset({ page }, limit)

    const [total, listings] = await Promise.all([
      this.prisma.listing.count({ where }),
      this.prisma.listing.findMany({
        where,
        include: this.getPendingListingInclude(),
        orderBy,
        skip: offset,
        take: limit,
      }),
    ])

    return {
      listings,
      pagination: paginate({ total, page, limit }),
    }
  }

  async getPendingListingRiskCandidates(
    filters: PendingListingsFilters,
  ): Promise<ListingRiskCandidate[]> {
    return this.prisma.listing.findMany({
      where: this.buildPendingListingsWhere(filters),
      select: this.getPendingListingRiskCandidateSelect(),
      orderBy: this.buildPendingListingsOrderBy(filters.sortField, filters.sortDirection),
    })
  }

  async getPendingListingsByIds(listingIds: string[], filters: PendingListingsFilters = {}) {
    if (listingIds.length === 0) return []

    return this.prisma.listing.findMany({
      where: {
        AND: [{ id: { in: listingIds } }, this.buildPendingListingsWhere(filters)],
      },
      include: this.getPendingListingInclude(),
    })
  }

  private buildPendingListingsWhere(filters: PendingListingsFilters): Prisma.ListingWhereInput {
    const where: Prisma.ListingWhereInput = { status: ApprovalStatus.PENDING }

    if (filters.emulatorIds?.length) {
      where.emulatorId = { in: filters.emulatorIds }
    }

    const search = filters.search?.trim()
    if (search) {
      where.OR = [
        { game: { title: { contains: search, mode: this.mode } } },
        { game: { system: { name: { contains: search, mode: this.mode } } } },
        { device: { modelName: { contains: search, mode: this.mode } } },
        { device: { brand: { name: { contains: search, mode: this.mode } } } },
        { emulator: { name: { contains: search, mode: this.mode } } },
        { author: { name: { contains: search, mode: this.mode } } },
      ]
    }

    return where
  }

  private buildPendingListingsOrderBy(
    sortField?: string | null,
    sortDirection?: 'asc' | 'desc' | null,
  ): Prisma.ListingOrderByWithRelationInput {
    const direction = sortDirection ?? Prisma.SortOrder.asc

    switch (sortField) {
      case 'game.title':
        return { game: { title: direction } }
      case 'game.system.name':
        return { game: { system: { name: direction } } }
      case 'device':
        return { device: { modelName: direction } }
      case 'emulator.name':
        return { emulator: { name: direction } }
      case 'author.name':
        return { author: { name: direction } }
      case 'createdAt':
        return { createdAt: direction }
      default:
        return { createdAt: Prisma.SortOrder.asc }
    }
  }

  private getActiveBanWhere(): Prisma.UserBanWhereInput {
    return {
      isActive: true,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    }
  }

  private getPendingListingInclude() {
    return {
      game: { include: { system: true } },
      device: { include: { brand: true } },
      emulator: true,
      author: {
        select: {
          id: true,
          name: true,
          userBans: {
            where: this.getActiveBanWhere(),
            select: { id: true, reason: true, bannedAt: true, expiresAt: true },
          },
        },
      },
      performance: true,
      customFieldValues: {
        include: {
          customFieldDefinition: {
            select: {
              id: true,
              type: true,
              label: true,
              name: true,
              options: true,
              defaultValue: true,
              rangeDecimals: true,
              rangeUnit: true,
              categoryId: true,
              categoryOrder: true,
              category: { select: { id: true, name: true, displayOrder: true } },
            },
          },
        },
      },
    } satisfies Prisma.ListingInclude
  }

  private getPendingListingRiskCandidateSelect() {
    return {
      id: true,
      authorId: true,
      author: {
        select: {
          userBans: {
            where: this.getActiveBanWhere(),
            select: { reason: true },
          },
        },
      },
      customFieldValues: {
        where: { customFieldDefinition: { name: EMULATOR_VERSION_FIELD_NAME } },
        select: {
          value: true,
          customFieldDefinition: { select: { name: true, label: true } },
        },
      },
    } satisfies Prisma.ListingSelect
  }

  /**
   * Build order by clause based on sort field
   */
  private buildOrderBy(
    sortField?: string,
    sortDirection?: 'asc' | 'desc',
  ): Prisma.ListingOrderByWithRelationInput | Prisma.ListingOrderByWithRelationInput[] {
    const direction: Prisma.SortOrder = sortDirection || this.sortOrder

    switch (sortField) {
      case 'game.title':
        return { game: { title: direction } }
      case 'game.system.name':
        return { game: { system: { name: direction } } }
      case 'device':
        return [{ device: { brand: { name: direction } } }, { device: { modelName: direction } }]
      case 'emulator.name':
        return { emulator: { name: direction } }
      case 'performance.rank':
        return { performance: { rank: direction } }
      case 'successRate':
        // Wilson Score already accounts for vote count in its calculation
        return [
          { successRate: direction }, // Primary sort by Wilson Score
          { createdAt: this.sortOrder }, // Tie breaker for identical scores
        ]
      case 'createdAt':
      default:
        return { createdAt: direction }
    }
  }

  /**
   * Get featured listings (high success rate)
   */
  async listFeatured(limit: number = 10, viewerId?: string) {
    const hiddenUserIds = await this.userBlocks.hiddenUserIds(viewerId)
    const listings = await this.prisma.listing.findMany({
      where: andWhere<Prisma.ListingWhereInput>(
        andWhere<Prisma.ListingWhereInput>(
          {
            status: ApprovalStatus.APPROVED,
            game: {
              status: ApprovalStatus.APPROVED,
            },
            // Filter by success rate using materialized column
            successRate: { gte: 0.7 },
            voteCount: { gte: 1 }, // Ensure at least one vote
          },
          buildReportAuthorVisibilityFilter(null, viewerId),
        ),
        hiddenAuthorsWhere(hiddenUserIds),
      ),
      take: limit,
      orderBy: [
        { successRate: 'desc' }, // Wilson Score accounts for both rate and confidence
        { createdAt: 'desc' }, // Tie breaker
      ],
      include: ListingsRepository.includes.forFeatured,
    })

    // Compute verified developer flags
    const verifiedPairs = listings.length
      ? await this.prisma.verifiedDeveloper.findMany({
          where: {
            OR: listings.flatMap((listing) =>
              listing.authorId
                ? [{ userId: listing.authorId, emulatorId: listing.emulatorId }]
                : [],
            ),
          },
          select: { userId: true, emulatorId: true },
        })
      : []
    const verifiedSet = new Set(verifiedPairs.map((v) => `${v.userId}_${v.emulatorId}`))

    // Use materialized stats
    return listings.map((listing) => {
      const upVotes = listing.upvoteCount
      const downVotes = listing.downvoteCount

      return {
        ...listing,
        upVotes,
        downVotes,
        totalVotes: listing.voteCount,
        successRate: calculateWilsonScore(upVotes, downVotes),
        userVote: null, // Featured listings don't need user vote info
        isVerifiedDeveloper: verifiedSet.has(`${listing.authorId}_${listing.emulatorId}`),
      }
    })
  }

  async listHomeFeatured(options: { viewerId?: string; showNsfw?: boolean }) {
    const hiddenUserIds = await this.userBlocks.hiddenUserIds(options.viewerId)
    const listings = await this.prisma.listing.findMany({
      where: andWhere<Prisma.ListingWhereInput>(
        andWhere<Prisma.ListingWhereInput>(
          {
            status: ApprovalStatus.APPROVED,
            game: {
              status: ApprovalStatus.APPROVED,
              ...(options.showNsfw ? {} : { isErotic: false }),
            },
          },
          buildReportAuthorVisibilityFilter(null, options.viewerId),
        ),
        hiddenAuthorsWhere(hiddenUserIds),
      ),
      orderBy: { createdAt: 'desc' },
      take: 3,
      include: ListingsRepository.includes.forHomeFeatured,
    })

    const verifiedDevelopers = listings.length
      ? await this.prisma.verifiedDeveloper.findMany({
          where: {
            OR: listings.flatMap((l) =>
              l.authorId ? [{ userId: l.authorId, emulatorId: l.emulatorId }] : [],
            ),
          },
          select: { userId: true, emulatorId: true },
        })
      : []
    const verifiedSet = new Set(verifiedDevelopers.map((v) => `${v.userId}_${v.emulatorId}`))

    return listings.map((listing) => ({
      ...listing,
      successRate: listing.successRate,
      upVotes: listing.upvoteCount,
      downVotes: listing.downvoteCount,
      totalVotes: listing.voteCount,
      isVerifiedDeveloper: verifiedSet.has(`${listing.authorId}_${listing.emulatorId}`),
    }))
  }

  /**
   * Get recent listings
   */
  async listRecent(limit: number = PAGINATION.DEFAULT_LIMIT) {
    return this.list({ limit, sortField: 'createdAt', sortDirection: 'desc' })
  }

  /**
   * Get listings by game
   */
  async listByGameId(gameId: string, userId?: string) {
    return this.list({ gameId, userId, limit: 100 })
  }

  /** Approved reports by `authorId`, as seen by the viewer described in `viewer`. */
  listByUserId(authorId: string, viewer: Pick<ListingFilters, 'userId' | 'userRole' | 'showNsfw'>) {
    return this.list({ ...viewer, authorId, approvalStatus: ApprovalStatus.APPROVED })
  }

  /**
   * Create a new listing with validation and auto-approval logic.
   * Returns the created listing row.
   */
  async create(input: {
    authorId: string
    userRole: Role
    gameId: string
    deviceId: string
    emulatorId: string
    performanceId: number
    notes?: string | null
    customFieldValues?: { customFieldDefinitionId: string; value: unknown }[] | null
  }) {
    const {
      authorId,
      userRole,
      gameId,
      deviceId,
      emulatorId,
      performanceId,
      notes,
      customFieldValues,
    } = input

    return this.prisma.$transaction(async (tx) => {
      // Validate custom fields
      await validateCustomFields(tx, emulatorId, customFieldValues)

      // Check game system compatibility with emulator
      const gameForValidation = await tx.game.findUnique({
        where: { id: gameId },
        select: { systemId: true },
      })
      if (!gameForValidation) throw ResourceError.game.notFound()

      const emulator = await tx.emulator.findUnique({
        where: { id: emulatorId },
        include: { systems: { select: { id: true } } },
      })
      if (!emulator) throw ResourceError.emulator.notFound()

      const isSystemCompatible = emulator.systems.some((s) => s.id === gameForValidation.systemId)
      if (!isSystemCompatible)
        throw AppError.badRequest("The selected emulator does not support this game's system")

      // Determine approval
      const canAutoApprove = await canUserAutoApprove(authorId, tx)
      const isAuthorOrHigher = roleIncludesRole(userRole, Role.AUTHOR)
      const status: ApprovalStatus =
        canAutoApprove || isAuthorOrHigher ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING

      // Create listing
      const newListing = await tx.listing.create({
        data: {
          gameId,
          deviceId,
          emulatorId,
          performanceId,
          notes,
          authorId,
          status,
          successRate: calculateWilsonScore(0, 0),
          ...((canAutoApprove || isAuthorOrHigher) && {
            processedByUserId: authorId,
            processedAt: new Date(),
            processedNotes:
              isAuthorOrHigher && !canAutoApprove
                ? 'Auto-approved (Author or higher role)'
                : 'Auto-approved (Trusted user)',
          }),
        },
      })

      // Create custom field values
      if (customFieldValues && customFieldValues.length > 0) {
        await tx.listingCustomFieldValue.createMany({
          data: customFieldValues.map((cfv) => ({
            listingId: newListing.id,
            customFieldDefinitionId: cfv.customFieldDefinitionId,
            value: cfv.value === null || cfv.value === undefined ? Prisma.JsonNull : cfv.value,
          })),
        })
      }

      if (status === ApprovalStatus.APPROVED) {
        await recordReportPublished(tx, {
          reportType: 'handheld',
          reportId: newListing.id,
          actorId: authorId,
        })
      }

      return newListing
    })
  }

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

  private static readonly moderatorInfoUserSelect = {
    id: true,
    name: true,
  } as const

  private static readonly moderatorInfoVoteSelect = {
    id: true,
    value: true,
    createdAt: true,
    nullifiedAt: true,
    user: { select: { id: true, name: true, trustScore: true } },
  } as const

  async getModeratorInfo(listingId: string) {
    const listing = await this.handleDatabaseOperation(
      () =>
        this.prisma.listing.findUnique({
          where: { id: listingId },
          select: {
            status: true,
            processedAt: true,
            processedNotes: true,
            processedByUser: { select: ListingsRepository.moderatorInfoUserSelect },
          },
        }),
      'Listing',
    )

    if (!listing) throw ResourceError.listing.notFound()

    const votes = await this.handleDatabaseOperation(
      () =>
        this.prisma.vote.findMany({
          where: { listingId },
          orderBy: { createdAt: 'desc' },
          select: ListingsRepository.moderatorInfoVoteSelect,
        }),
      'Vote',
    )

    const voteCounts = computeVoteCounts(votes)

    return {
      approval: {
        status: listing.status,
        processedAt: listing.processedAt,
        processedNotes: listing.processedNotes,
        processedBy: listing.processedByUser,
      },
      votes,
      voteCounts,
    }
  }
}
