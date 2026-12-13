import { PAGINATION } from '@/data/constants'
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { AppError, ResourceError } from '@/lib/errors'
import { canUserAutoApprove } from '@/lib/trust/service'
import { EMULATOR_VERSION_FIELD_NAME } from '@/schemas/submissionRisk'
import { recordReportPublished } from '@/server/notifications/events/report-events'
import {
  hiddenCommentSubtreeIds,
  threadAuthorIds,
  withoutDeletedText,
} from '@/server/utils/comment-visibility'
import { computeVoteCounts } from '@/server/utils/moderator-info'
import { paginate, calculateOffset } from '@/server/utils/pagination'
import { toCustomFieldValueRows } from '@/server/utils/prisma-json'
import {
  buildShadowBanFilter,
  buildApprovalStatusFilter,
  buildNsfwFilter,
  buildReportAuthorVisibilityFilter,
} from '@/server/utils/query-builders'
import { andWhere, hiddenAuthorsWhere } from '@/server/utils/user-block-filters'
import { validateCustomFields } from '@/server/utils/validate-custom-fields'
import { roleIncludesRole } from '@/utils/permission-system'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { Prisma, ApprovalStatus, type PcOs, Role } from '@orm/client'
import { BaseRepository } from './base.repository'

export interface PcListingFilters {
  gameId?: string
  systemIds?: string[]
  cpuIds?: string[]
  gpuIds?: string[]
  emulatorIds?: string[]
  performanceIds?: number[]
  searchTerm?: string
  page?: number
  limit?: number
  sortField?: string
  sortDirection?: 'asc' | 'desc'
  approvalStatus?: ApprovalStatus
  myListings?: boolean
  userId?: string
  userRole?: Role
  showNsfw?: boolean
  osFilter?: PcOs[]
  memoryMin?: number
  memoryMax?: number
  canSeeBannedUsers?: boolean
  /** Lists leave Windows games out; a game's own page shows all of its reports. */
  includeWindowsGames?: boolean
}

export interface PcListingRiskCandidate {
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

export interface PendingPcListingsFilters {
  emulatorIds?: string[]
  search?: string
  page?: number
  limit?: number
  sortField?: string
  sortDirection?: 'asc' | 'desc'
}

function getActiveUserBanWhere(): Prisma.UserBanWhereInput {
  return {
    isActive: true,
    OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
  }
}

// PC Reports are about emulation, so Windows games are left out. A system without a key is
// not Windows, and `not` alone would drop it because SQL never matches NULL.
const NOT_WINDOWS_SYSTEM = {
  OR: [{ key: null }, { key: { not: 'microsoft_windows' } }],
} satisfies Prisma.SystemWhereInput

function appendAndCondition(
  where: Prisma.PcListingWhereInput,
  condition: Prisma.PcListingWhereInput,
) {
  where.AND = [...(Array.isArray(where.AND) ? where.AND : where.AND ? [where.AND] : []), condition]
}

export function buildPcListingListWhere(
  filters: PcListingFilters,
  mode: Prisma.QueryMode = Prisma.QueryMode.insensitive,
  hiddenUserIds: readonly string[] = [],
): Prisma.PcListingWhereInput {
  const {
    gameId,
    systemIds,
    cpuIds,
    gpuIds,
    emulatorIds,
    performanceIds,
    searchTerm,
    approvalStatus,
    myListings,
    userId,
    userRole,
    showNsfw,
    osFilter,
    memoryMin,
    memoryMax,
    canSeeBannedUsers = false,
    includeWindowsGames = false,
  } = filters

  const where: Prisma.PcListingWhereInput = {
    ...(gameId ? { gameId } : {}),
    ...(myListings && userId ? { authorId: userId } : {}),
    game: {
      status: ApprovalStatus.APPROVED,
      ...(includeWindowsGames ? {} : { system: NOT_WINDOWS_SYSTEM }),
      ...buildNsfwFilter(showNsfw),
      ...(systemIds?.length ? { systemId: { in: systemIds } } : {}),
    },
    ...(cpuIds?.length ? { cpuId: { in: cpuIds } } : {}),
    ...(gpuIds?.length ? { gpuId: { in: gpuIds } } : {}),
    ...(emulatorIds?.length ? { emulatorId: { in: emulatorIds } } : {}),
    ...(performanceIds?.length ? { performanceId: { in: performanceIds } } : {}),
    ...(osFilter?.length ? { os: { in: osFilter } } : {}),
    ...(memoryMin ? { memorySize: { gte: memoryMin } } : {}),
    ...(memoryMax ? { memorySize: { lte: memoryMax } } : {}),
    ...(searchTerm
      ? {
          OR: [
            {
              game: {
                title: { contains: searchTerm, mode },
                system: NOT_WINDOWS_SYSTEM,
              },
            },
            { cpu: { modelName: { contains: searchTerm, mode } } },
            { gpu: { modelName: { contains: searchTerm, mode } } },
            { emulator: { name: { contains: searchTerm, mode } } },
            { notes: { contains: searchTerm, mode } },
          ],
        }
      : {}),
  }

  const statusFilter = buildApprovalStatusFilter(userRole, userId, approvalStatus, 'authorId')
  if (statusFilter) {
    if (Array.isArray(statusFilter)) {
      if (where.OR) {
        appendAndCondition(where, { OR: Array.isArray(where.OR) ? where.OR : [where.OR] })
        appendAndCondition(where, { OR: statusFilter })
        delete where.OR
      } else {
        where.OR = statusFilter
      }
    } else {
      Object.assign(where, statusFilter)
    }
  }

  const authorVisibility = canSeeBannedUsers
    ? undefined
    : buildReportAuthorVisibilityFilter(userRole, userId)
  if (authorVisibility) appendAndCondition(where, authorVisibility)

  return andWhere(where, hiddenAuthorsWhere(hiddenUserIds))
}

export function buildPendingPcListingsWhere(
  filters: PendingPcListingsFilters,
  mode: Prisma.QueryMode = Prisma.QueryMode.insensitive,
): Prisma.PcListingWhereInput {
  const { emulatorIds } = filters
  const search = filters.search?.trim()

  return {
    status: ApprovalStatus.PENDING,
    ...(emulatorIds?.length ? { emulatorId: { in: emulatorIds } } : {}),
    ...(search
      ? {
          OR: [
            { game: { title: { contains: search, mode } } },
            { cpu: { modelName: { contains: search, mode } } },
            { gpu: { modelName: { contains: search, mode } } },
            { emulator: { name: { contains: search, mode } } },
            { author: { name: { contains: search, mode } } },
          ],
        }
      : {}),
  }
}

export class PcListingsRepository extends BaseRepository {
  private readonly userBlocks = createUserBlockService(this.prisma)

  // Static query shapes for this repository
  static readonly includes = {
    minimal: {
      game: { select: { id: true, title: true } },
      emulator: { select: { id: true, name: true } },
      performance: true,
      author: { select: { id: true, name: true } },
      cpu: { include: { brand: true } },
      gpu: { include: { brand: true } },
    } satisfies Prisma.PcListingInclude,

    default: {
      game: { select: { id: true, title: true, systemId: true } },
      emulator: { select: { id: true, name: true, logo: true } },
      performance: true,
      author: { select: { id: true, name: true, profileImage: true } },
      cpu: { include: { brand: true } },
      gpu: { include: { brand: true } },
    } satisfies Prisma.PcListingInclude,

    forList: {
      game: { include: { system: true } },
      cpu: { include: { brand: true } },
      gpu: { include: { brand: true } },
      emulator: true,
      performance: true,
      author: {
        include: {
          userBans: {
            where: getActiveUserBanWhere(),
            select: { id: true, reason: true, bannedAt: true, expiresAt: true },
          },
        },
      },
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
              displayOrder: true,
              category: { select: { id: true, name: true, displayOrder: true } },
            },
          },
        },
      },
      _count: { select: { reports: true, votes: true, comments: { where: { deletedAt: null } } } },
    } satisfies Prisma.PcListingInclude,

    forGetById: {
      game: { include: { system: true } },
      emulator: { select: { id: true, name: true, logo: true } },
      performance: { select: { id: true, label: true, rank: true, description: true } },
      author: { select: { id: true, name: true, profileImage: true } },
      cpu: { include: { brand: true } },
      gpu: { include: { brand: true } },
      _count: { select: { comments: true, votes: true } },
    } satisfies Prisma.PcListingInclude,

    forDetails: {
      game: { include: { system: true } },
      cpu: { include: { brand: true } },
      gpu: { include: { brand: true } },
      emulator: { include: { customFieldDefinitions: { orderBy: { displayOrder: 'asc' } } } },
      performance: true,
      author: true,
      developerVerifications: {
        include: { developer: { select: { id: true, name: true } } },
      },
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
              displayOrder: true,
              category: {
                select: {
                  id: true,
                  name: true,
                  displayOrder: true,
                },
              },
            },
          },
        },
      },
      _count: { select: { votes: true, comments: { where: { deletedAt: null } }, reports: true } },
    } satisfies Prisma.PcListingInclude,
    forTopBySuccessRate: {
      game: { include: { system: true } },
      emulator: { select: { id: true, name: true, logo: true } },
      performance: {
        select: {
          id: true,
          label: true,
          rank: true,
          description: true,
        },
      },
      author: { select: { id: true, name: true, profileImage: true } },
      cpu: { include: { brand: true } },
      gpu: { include: { brand: true } },
      _count: { select: { comments: true, votes: true } },
    } satisfies Prisma.PcListingInclude,

    forFeatured: {
      game: { include: { system: true } },
      emulator: { select: { id: true, name: true, logo: true } },
      performance: { select: { id: true, label: true, rank: true, description: true } },
      author: { select: { id: true, name: true, profileImage: true } },
      cpu: { include: { brand: true } },
      gpu: { include: { brand: true } },
      _count: { select: { comments: true, votes: true } },
    } satisfies Prisma.PcListingInclude,
  } as const

  async list(filters: PcListingFilters): Promise<{
    pcListings: Prisma.PcListingGetPayload<{
      include: typeof PcListingsRepository.includes.forList
    }>[]
    pagination: {
      total: number
      pages: number
      page: number
      offset: number
      limit: number
    }
  }> {
    const { page = 1, limit = PAGINATION.DEFAULT_LIMIT, sortField, sortDirection } = filters

    const hiddenUserIds = await this.userBlocks.hiddenUserIds(filters.userId)
    const where = buildPcListingListWhere(filters, this.mode, hiddenUserIds)

    // Build orderBy based on sort field
    const orderBy: Prisma.PcListingOrderByWithRelationInput[] = []

    if (sortField && sortDirection) {
      switch (sortField) {
        case 'game.title':
          orderBy.push({ game: { title: sortDirection } })
          break
        case 'game.system.name':
          orderBy.push({ game: { system: { name: sortDirection } } })
          break
        case 'cpu':
          orderBy.push({ cpu: { modelName: sortDirection } })
          break
        case 'gpu':
          orderBy.push({ gpu: { modelName: sortDirection } })
          break
        case 'emulator.name':
          orderBy.push({ emulator: { name: sortDirection } })
          break
        case 'performance.rank':
          orderBy.push({ performance: { rank: sortDirection } })
          break
        case 'author.name':
          orderBy.push({ author: { name: sortDirection } })
          break
        case 'memorySize':
          orderBy.push({ memorySize: sortDirection })
          break
        case 'status':
          orderBy.push({ status: sortDirection })
          break
        case 'createdAt':
          orderBy.push({ createdAt: sortDirection })
          break
        case 'successRate':
          orderBy.push({ successRate: sortDirection })
          orderBy.push({ createdAt: Prisma.SortOrder.desc })
          break
        case 'votes':
          orderBy.push({ voteCount: sortDirection })
          break
      }
    }

    if (!orderBy.length) orderBy.push({ createdAt: 'desc' })

    // Calculate offset
    const actualOffset = calculateOffset({ page }, limit)

    // Execute queries in parallel
    const [total, pcListings] = await Promise.all([
      this.prisma.pcListing.count({ where }),
      this.prisma.pcListing.findMany({
        where,
        include: PcListingsRepository.includes.forList,
        orderBy,
        skip: actualOffset,
        take: limit,
      }),
    ])

    const pagination = paginate({ total, page, limit })

    const transformedListings = pcListings.map((listing) => {
      const upVotes = listing.upvoteCount
      const downVotes = listing.downvoteCount

      return {
        ...listing,
        upVotes,
        downVotes,
        totalVotes: listing.voteCount,
        successRate: calculateWilsonScore(upVotes, downVotes),
      }
    })

    return {
      pcListings: transformedListings,
      pagination,
    }
  }

  async getById(id: string): Promise<Prisma.PcListingGetPayload<{
    include: typeof PcListingsRepository.includes.forGetById
  }> | null> {
    return this.prisma.pcListing.findUnique({
      where: { id },
      include: PcListingsRepository.includes.forGetById,
    })
  }

  async getByIdWithDetails(
    id: string,
    canSeeBannedUsers: boolean = false,
    userId?: string,
  ): Promise<
    | (Prisma.PcListingGetPayload<{ include: typeof PcListingsRepository.includes.forDetails }> & {
        userVote: boolean | null
        upvotes: number
        downvotes: number
        isVerifiedDeveloper: boolean
        upVotes: number
        downVotes: number
      })
    | null
  > {
    const authorVisibility = canSeeBannedUsers
      ? undefined
      : buildReportAuthorVisibilityFilter(null, userId)
    const where: Prisma.PcListingWhereInput = {
      id,
      ...(canSeeBannedUsers ? {} : { NOT: { status: ApprovalStatus.REJECTED } }),
      ...(authorVisibility && { AND: [authorVisibility] }),
    }

    const pcListing = await this.prisma.pcListing.findFirst({
      where,
      include: PcListingsRepository.includes.forDetails,
    })

    if (!pcListing) return null

    await this.userBlocks.assertReportVisible(userId, pcListing.authorId)

    // Fetch all additional data in parallel for better performance
    const [userVoteResult, upvotes, downvotes] = await Promise.all([
      // Get user's vote if logged in
      userId
        ? this.prisma.pcListingVote.findUnique({
            where: {
              userId_pcListingId: {
                userId,
                pcListingId: id,
              },
            },
          })
        : Promise.resolve(null),
      // Count upvotes
      this.prisma.pcListingVote.count({
        where: { pcListingId: id, value: true },
      }),
      // Count downvotes
      this.prisma.pcListingVote.count({
        where: { pcListingId: id, value: false },
      }),
    ])

    // Compute verified developer for author/emulator
    const verified = pcListing.authorId
      ? await this.prisma.verifiedDeveloper.findFirst({
          where: { userId: pcListing.authorId, emulatorId: pcListing.emulatorId },
          select: { id: true },
        })
      : null

    return {
      ...pcListing,
      userVote: userVoteResult ? userVoteResult.value : null,
      upvotes,
      downvotes,
      // Add camelCase duplicates for API consumers that expect upVotes/downVotes
      upVotes: upvotes,
      downVotes: downvotes,
      successRate: calculateWilsonScore(upvotes, downvotes),
      isVerifiedDeveloper: !!verified,
    }
  }

  async commentThreadPinContext(pcListingId: string) {
    return this.prisma.pcListing.findUnique({
      where: { id: pcListingId },
      select: {
        id: true,
        emulatorId: true,
        pinnedCommentId: true,
        pinnedAt: true,
        pinnedByUser: { select: { id: true, name: true, profileImage: true, role: true } },
      },
    })
  }

  async listCommentThread(
    pcListingId: string,
    options: { viewerRole?: Role; viewerId?: string } = {},
  ) {
    const viewerId = options.viewerId
    const [comments, hiddenUserIds, votes] = await Promise.all([
      this.prisma.pcListingComment.findMany({
        where: { pcListingId, user: buildShadowBanFilter(options.viewerRole) },
        include: { user: { select: { id: true, name: true, profileImage: true, role: true } } },
      }),
      this.userBlocks.hiddenUserIds(viewerId),
      viewerId
        ? this.prisma.pcListingCommentVote.findMany({
            where: { userId: viewerId, comment: { pcListingId } },
            select: { commentId: true, value: true },
          })
        : Promise.resolve([]),
      this.assertThreadVisible(pcListingId, viewerId),
    ])

    const hiddenCommentIds =
      hiddenUserIds.length === 0
        ? new Set<string>()
        : hiddenCommentSubtreeIds(await this.commentThreadSkeleton(pcListingId), hiddenUserIds)
    const votesByComment = new Map(votes.map((vote) => [vote.commentId, vote.value]))
    return comments
      .filter((comment) => !hiddenCommentIds.has(comment.id))
      .map((comment) => ({
        ...withoutDeletedText(comment),
        userVote: votesByComment.get(comment.id) ?? null,
      }))
  }

  // A block that hides the report also hides its comments.
  private async assertThreadVisible(pcListingId: string, viewerId: string | undefined) {
    if (!viewerId) return
    const report = await this.prisma.pcListing.findUnique({
      where: { id: pcListingId },
      select: { authorId: true },
    })
    await this.userBlocks.assertReportVisible(viewerId, report?.authorId ?? null)
  }

  async commentTargets(pcListingId: string, parentId?: string | null) {
    const [pcListing, parent, authorIds] = await Promise.all([
      this.prisma.pcListing.findUnique({ where: { id: pcListingId }, select: { authorId: true } }),
      parentId
        ? this.prisma.pcListingComment.findUnique({
            where: { id: parentId },
            select: { pcListingId: true, userId: true },
          })
        : Promise.resolve(null),
      parentId ? this.replyChainAuthorIds(pcListingId, parentId) : Promise.resolve([]),
    ])
    return {
      pcListing,
      parent,
      threadAuthorIds: authorIds,
    }
  }

  createComment(input: {
    content: string
    userId: string
    pcListingId: string
    parentId?: string | null
  }) {
    return this.prisma.pcListingComment.create({
      data: {
        content: input.content,
        userId: input.userId,
        pcListingId: input.pcListingId,
        parentId: input.parentId ?? null,
      },
      include: { user: { select: { id: true, name: true, profileImage: true, role: true } } },
    })
  }

  async commentById(id: string) {
    return this.prisma.pcListingComment.findUnique({
      where: { id },
      select: { userId: true, deletedAt: true, pcListingId: true },
    })
  }

  /** Fails when the comment is deleted. */
  async updateCommentContent(id: string, content: string) {
    return this.prisma.pcListingComment.update({
      where: { id, deletedAt: null },
      data: { content, isEdited: true },
      include: { user: { select: { id: true, name: true, profileImage: true, role: true } } },
    })
  }

  // The row stays as a placeholder for its replies. Returns whether the comment was pinned.
  async deleteAndUnpinComment(id: string): Promise<boolean> {
    await this.prisma.pcListingComment.update({ where: { id }, data: { deletedAt: new Date() } })
    const unpinned = await this.prisma.pcListing.updateMany({
      where: { pinnedCommentId: id },
      data: { pinnedCommentId: null, pinnedByUserId: null, pinnedAt: null },
    })
    return unpinned.count > 0
  }

  /** Authors of `commentId` and every comment above it. */
  async replyChainAuthorIds(pcListingId: string, commentId: string) {
    return threadAuthorIds(await this.commentThreadSkeleton(pcListingId), commentId)
  }

  // The whole thread: list queries drop banned authors' comments.
  private commentThreadSkeleton(pcListingId: string) {
    return this.prisma.pcListingComment.findMany({
      where: { pcListingId },
      select: { id: true, parentId: true, userId: true },
    })
  }

  async getTopBySuccessRate(
    minVotes: number = 3,
    limit: number = 10,
  ): Promise<
    Prisma.PcListingGetPayload<{ include: typeof PcListingsRepository.includes.forGetById }>[]
  > {
    return this.prisma.pcListing.findMany({
      where: {
        voteCount: { gte: minVotes },
        status: ApprovalStatus.APPROVED,
      },
      include: PcListingsRepository.includes.forTopBySuccessRate,
      orderBy: [{ successRate: Prisma.SortOrder.desc }, { createdAt: Prisma.SortOrder.desc }],
      take: limit,
    })
  }

  async getByGameId(
    gameId: string,
    limit: number = PAGINATION.DEFAULT_LIMIT,
  ): Promise<
    Prisma.PcListingGetPayload<{ include: typeof PcListingsRepository.includes.forGetById }>[]
  > {
    const result = await this.list({
      gameId,
      limit,
      sortField: 'successRate',
      sortDirection: 'desc',
    })
    return result.pcListings
  }

  async getByCpuId(
    cpuId: string,
    limit: number = PAGINATION.DEFAULT_LIMIT,
  ): Promise<
    Prisma.PcListingGetPayload<{ include: typeof PcListingsRepository.includes.forGetById }>[]
  > {
    return this.list({
      cpuIds: [cpuId],
      limit,
      sortField: 'successRate',
      sortDirection: Prisma.SortOrder.desc,
    }).then((result) => result.pcListings)
  }

  async getByGpuId(
    gpuId: string,
    limit: number = PAGINATION.DEFAULT_LIMIT,
  ): Promise<
    Prisma.PcListingGetPayload<{ include: typeof PcListingsRepository.includes.forGetById }>[]
  > {
    return this.list({
      gpuIds: [gpuId],
      limit,
      sortField: 'successRate',
      sortDirection: Prisma.SortOrder.desc,
    }).then((result) => result.pcListings)
  }

  async getFeatured(
    limit: number = 3,
  ): Promise<
    Prisma.PcListingGetPayload<{ include: typeof PcListingsRepository.includes.forGetById }>[]
  > {
    const listings = await this.prisma.pcListing.findMany({
      where: {
        status: ApprovalStatus.APPROVED,
        voteCount: { gte: 2 },
        successRate: { gte: 0.8 },
      },
      include: PcListingsRepository.includes.forFeatured,
      orderBy: { createdAt: this.sortOrder },
      take: limit,
    })

    return listings.map((listing) => {
      const upVotes = listing.upvoteCount
      const downVotes = listing.downvoteCount

      return {
        ...listing,
        upVotes,
        downVotes,
        totalVotes: listing.voteCount,
        successRate: calculateWilsonScore(upVotes, downVotes),
      }
    })
  }

  async updateVoteCounts(
    pcListingId: string,
    upvoteChange: number,
    downvoteChange: number,
  ): Promise<void> {
    await this.prisma.pcListing.update({
      where: { id: pcListingId },
      data: {
        upvoteCount: { increment: upvoteChange },
        downvoteCount: { increment: downvoteChange },
        voteCount: { increment: upvoteChange + downvoteChange },
      },
    })

    // Update Wilson score
    const pcListing = await this.prisma.pcListing.findUnique({
      where: { id: pcListingId },
      select: { upvoteCount: true, downvoteCount: true },
    })

    if (pcListing) {
      const wilsonScore = calculateWilsonScore(pcListing.upvoteCount, pcListing.downvoteCount)
      await this.prisma.pcListing.update({
        where: { id: pcListingId },
        data: { successRate: wilsonScore },
      })
    }
  }

  async create(input: {
    authorId: string
    userRole: Role
    gameId: string
    cpuId: string
    gpuId?: string | null
    emulatorId: string
    performanceId: number
    memorySize: number
    os: PcOs
    osVersion: string
    notes?: string | null
    customFieldValues?: { customFieldDefinitionId: string; value?: unknown }[] | null
  }): Promise<
    Prisma.PcListingGetPayload<{ include: typeof PcListingsRepository.includes.forList }>
  > {
    const {
      authorId,
      userRole,
      gameId,
      cpuId,
      gpuId,
      emulatorId,
      performanceId,
      memorySize,
      os,
      osVersion,
      notes,
      customFieldValues,
    } = input

    // Check for existing PC listing with same combination
    const existing = await this.prisma.pcListing.findFirst({
      where: {
        gameId,
        cpuId,
        ...(gpuId ? { gpuId } : { gpuId: null }),
        emulatorId,
        authorId,
      },
    })
    if (existing) throw ResourceError.pcListing.alreadyExists()

    // Validate referenced entities and compatibility
    const [game, cpu, gpu, emulator, performance] = await Promise.all([
      this.prisma.game.findUnique({ where: { id: gameId }, select: { id: true, systemId: true } }),
      this.prisma.cpu.findUnique({ where: { id: cpuId } }),
      gpuId ? this.prisma.gpu.findUnique({ where: { id: gpuId } }) : Promise.resolve(null),
      this.prisma.emulator.findUnique({
        where: { id: emulatorId },
        include: { systems: { select: { id: true } } },
      }),
      this.prisma.performanceScale.findUnique({ where: { id: performanceId } }),
    ])

    if (!game) throw ResourceError.game.notFound()
    if (!cpu) throw ResourceError.cpu.notFound()
    if (gpuId && !gpu) throw ResourceError.gpu.notFound()
    if (!emulator) throw ResourceError.emulator.notFound()
    if (!performance) throw ResourceError.performanceScale.notFound()

    const isSystemCompatible = emulator.systems.some((s) => s.id === game.systemId)
    if (!isSystemCompatible)
      return AppError.badRequest("The selected emulator does not support this game's system")

    const created = await this.prisma.$transaction(async (tx) => {
      await validateCustomFields(tx, emulatorId, customFieldValues)

      const canAutoApprove = await canUserAutoApprove(authorId, tx)
      const isAuthorOrHigher = roleIncludesRole(userRole, Role.AUTHOR)
      const status: ApprovalStatus =
        canAutoApprove || isAuthorOrHigher ? ApprovalStatus.APPROVED : ApprovalStatus.PENDING

      const pcListing = await tx.pcListing.create({
        data: {
          gameId,
          cpuId,
          ...(gpuId ? { gpuId } : {}),
          emulatorId,
          performanceId,
          memorySize,
          os,
          osVersion,
          notes: notes?.trim() ?? null,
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

      await tx.pcListingCustomFieldValue.createMany({
        data: toCustomFieldValueRows(customFieldValues).map((row) => ({
          pcListingId: pcListing.id,
          ...row,
        })),
      })

      if (status === ApprovalStatus.APPROVED) {
        await recordReportPublished(tx, {
          reportType: 'pc',
          reportId: pcListing.id,
          actorId: authorId,
        })
      }
      return pcListing
    })

    const result = await this.prisma.pcListing.findUnique({
      where: { id: created.id },
      include: PcListingsRepository.includes.forList,
    })

    if (!result) return AppError.internalError('Failed to load created PC report')
    return result
  }

  async update(
    id: string,
    data: Prisma.PcListingUpdateInput,
  ): Promise<
    Prisma.PcListingGetPayload<{ include: typeof PcListingsRepository.includes.default }>
  > {
    return this.prisma.pcListing.update({
      where: { id },
      data,
      include: PcListingsRepository.includes.default,
    })
  }

  async delete(id: string): Promise<void> {
    await this.prisma.pcListing.delete({
      where: { id },
    })
  }

  async stats(): Promise<{
    total: number
    pending: number
    approved: number
    rejected: number
  }> {
    const [pending, approved, rejected] = await Promise.all([
      this.prisma.pcListing.count({ where: { status: ApprovalStatus.PENDING } }),
      this.prisma.pcListing.count({ where: { status: ApprovalStatus.APPROVED } }),
      this.prisma.pcListing.count({ where: { status: ApprovalStatus.REJECTED } }),
    ])

    return {
      total: pending + approved + rejected,
      pending,
      approved,
      rejected,
    }
  }

  async getUserVote(userId: string, pcListingId: string): Promise<boolean | null> {
    const vote = await this.prisma.pcListingVote.findUnique({
      where: {
        userId_pcListingId: {
          userId,
          pcListingId,
        },
      },
    })
    return vote ? vote.value : null
  }

  async getExistingVote(userId: string, pcListingId: string): Promise<{ value: boolean } | null> {
    return this.prisma.pcListingVote.findUnique({
      where: {
        userId_pcListingId: {
          userId,
          pcListingId,
        },
      },
    })
  }

  async getPendingListings(filters: PendingPcListingsFilters = {}): Promise<{
    pcListings: Prisma.PcListingGetPayload<{
      include: typeof PcListingsRepository.includes.forList
    }>[]
    pagination: {
      total: number
      pages: number
      page: number
      offset: number
      limit: number
    }
  }> {
    const {
      emulatorIds,
      search,
      page = 1,
      limit = PAGINATION.DEFAULT_LIMIT,
      sortField,
      sortDirection = 'asc',
    } = filters

    const where = this.buildPendingListingsWhere({ emulatorIds, search })
    const actualOffset = calculateOffset({ page }, limit)
    const orderBy = this.buildOrderBy(sortField, sortDirection)

    const [total, pcListings] = await Promise.all([
      this.prisma.pcListing.count({ where }),
      this.prisma.pcListing.findMany({
        where,
        include: PcListingsRepository.includes.forList,
        orderBy,
        skip: actualOffset,
        take: limit,
      }),
    ])

    return {
      pcListings,
      pagination: paginate({ total: total, page, limit: limit }),
    }
  }

  async getPendingListingRiskCandidates(
    filters: PendingPcListingsFilters,
  ): Promise<PcListingRiskCandidate[]> {
    return this.prisma.pcListing.findMany({
      where: this.buildPendingListingsWhere(filters),
      select: this.getPendingListingRiskCandidateSelect(),
      orderBy: this.buildOrderBy(filters.sortField, filters.sortDirection ?? 'asc'),
    })
  }

  async getPendingListingsByIds(
    pcListingIds: string[],
    filters: PendingPcListingsFilters = {},
  ): Promise<
    Prisma.PcListingGetPayload<{
      include: typeof PcListingsRepository.includes.forList
    }>[]
  > {
    if (pcListingIds.length === 0) return []

    return this.prisma.pcListing.findMany({
      where: {
        AND: [{ id: { in: pcListingIds } }, this.buildPendingListingsWhere(filters)],
      },
      include: PcListingsRepository.includes.forList,
    })
  }

  private buildPendingListingsWhere(filters: PendingPcListingsFilters): Prisma.PcListingWhereInput {
    return buildPendingPcListingsWhere(filters, this.mode)
  }

  private getPendingListingRiskCandidateSelect() {
    return {
      id: true,
      authorId: true,
      author: {
        select: {
          userBans: {
            where: getActiveUserBanWhere(),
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
    } satisfies Prisma.PcListingSelect
  }

  async getVerifiedEmulatorIds(userId: string): Promise<string[]> {
    const verifiedEmulators = await this.prisma.verifiedDeveloper.findMany({
      where: { userId },
      select: { emulatorId: true },
    })
    return verifiedEmulators.map((ve) => ve.emulatorId)
  }

  private buildOrderBy(
    sortField?: string,
    sortDirection: 'asc' | 'desc' = 'desc',
  ): Prisma.PcListingOrderByWithRelationInput[] {
    const orderBy: Prisma.PcListingOrderByWithRelationInput[] = []

    if (sortField) {
      switch (sortField) {
        case 'game.title':
          orderBy.push({ game: { title: sortDirection } })
          break
        case 'game.system.name':
          orderBy.push({ game: { system: { name: sortDirection } } })
          break
        case 'cpu':
          orderBy.push({ cpu: { modelName: sortDirection } })
          break
        case 'gpu':
          orderBy.push({ gpu: { modelName: sortDirection } })
          break
        case 'emulator.name':
          orderBy.push({ emulator: { name: sortDirection } })
          break
        case 'performance.rank':
          orderBy.push({ performance: { rank: sortDirection } })
          break
        case 'author.name':
          orderBy.push({ author: { name: sortDirection } })
          break
        case 'memorySize':
          orderBy.push({ memorySize: sortDirection })
          break
        case 'status':
          orderBy.push({ status: sortDirection })
          break
        case 'createdAt':
          orderBy.push({ createdAt: sortDirection })
          break
      }
    }

    if (!orderBy.length) orderBy.push({ createdAt: sortDirection })

    return orderBy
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

  async getModeratorInfo(pcListingId: string) {
    const pcListing = await this.handleDatabaseOperation(
      () =>
        this.prisma.pcListing.findUnique({
          where: { id: pcListingId },
          select: {
            status: true,
            processedAt: true,
            processedNotes: true,
            processedByUser: { select: PcListingsRepository.moderatorInfoUserSelect },
          },
        }),
      'PcListing',
    )

    if (!pcListing) throw ResourceError.pcListing.notFound()

    const votes = await this.handleDatabaseOperation(
      () =>
        this.prisma.pcListingVote.findMany({
          where: { pcListingId },
          orderBy: { createdAt: 'desc' },
          select: PcListingsRepository.moderatorInfoVoteSelect,
        }),
      'PcListingVote',
    )

    const voteCounts = computeVoteCounts(votes)

    return {
      approval: {
        status: pcListing.status,
        processedAt: pcListing.processedAt,
        processedNotes: pcListing.processedNotes,
        processedBy: pcListing.processedByUser,
      },
      votes,
      voteCounts,
    }
  }
}
