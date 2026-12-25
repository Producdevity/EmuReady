import { sum, sumBy } from 'remeda'
import { type ListingType, type Severity } from '@/schemas/common'
import {
  type GetUserVotesInput,
  type GetVotesOnAuthorListingsInput,
} from '@/schemas/voteInvestigation'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { buildSearchFilter } from '@/server/utils/query-builders'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { Prisma, type PrismaClient } from '@orm/client'

const VOTED_GAME_SELECT = {
  select: { title: true, boxartUrl: true, imageUrl: true, bannerUrl: true },
} satisfies Prisma.GameDefaultArgs

const HARDWARE_SELECT = {
  select: { modelName: true, brand: { select: { name: true } } },
} as const

const VOTED_HANDHELD_REPORT_FIELDS = {
  id: true,
  game: VOTED_GAME_SELECT,
  emulator: { select: { name: true } },
  device: HARDWARE_SELECT,
} satisfies Prisma.ListingSelect

const VOTED_PC_REPORT_FIELDS = {
  id: true,
  game: VOTED_GAME_SELECT,
  emulator: { select: { name: true } },
  cpu: HARDWARE_SELECT,
  gpu: HARDWARE_SELECT,
} satisfies Prisma.PcListingSelect

type VotedHandheldReport = Prisma.ListingGetPayload<{ select: typeof VOTED_HANDHELD_REPORT_FIELDS }>
type VotedPcReport = Prisma.PcListingGetPayload<{ select: typeof VOTED_PC_REPORT_FIELDS }>
type VotedGame = Prisma.GameGetPayload<typeof VOTED_GAME_SELECT>

interface VotedReport {
  type: ListingType
  listingId: string
  game: VotedGame
  hardware: string
  emulator: string
}

function toVotedHandheldReport(report: VotedHandheldReport): VotedReport {
  return {
    type: 'handheld',
    listingId: report.id,
    game: report.game,
    hardware: brandedName(report.device),
    emulator: report.emulator.name,
  }
}

function toVotedPcReport(report: VotedPcReport): VotedReport {
  return {
    type: 'pc',
    listingId: report.id,
    game: report.game,
    hardware: `${brandedName(report.cpu)} / ${graphicsLabel(report.gpu)}`,
    emulator: report.emulator.name,
  }
}

interface UnifiedVote extends VotedReport {
  id: string
  value: boolean
  createdAt: Date
  nullifiedAt: Date | null
  authorId: string | null
  authorName: string | null
}

type VotePatternFlagType =
  'RAPID_VOTING' | 'SINGLE_AUTHOR_TARGETING' | 'ALL_DOWNVOTES' | 'HIGH_VOLUME'

interface VotePatternFlag {
  type: VotePatternFlagType
  severity: Severity
  description: string
}

interface TargetedAuthor {
  authorId: string
  authorName: string | null
  totalVotes: number
  downvotes: number
  concentration: number
}

export interface VotePatternAnalysis {
  summary: {
    totalVotes: number
    upvotes: number
    downvotes: number
    /** Votes of any kind that are not counted. */
    nullifiedVotes: number
    downvotePercentage: number
    votesLast24h: number
    votesLast7d: number
    averageVotesPerDay: number
  }
  targetedAuthors: TargetedAuthor[]
  flags: VotePatternFlag[]
}

interface VoteTally {
  downvotes: number
  totalVotes: number
}

function mostDownvotesFirst(a: VoteTally, b: VoteTally) {
  return b.downvotes - a.downvotes || b.totalVotes - a.totalVotes
}

export async function getUserVotes(prisma: PrismaClient, params: GetUserVotesInput) {
  const { userId, voteType, listingType, sortField, sortDirection, includeNullified } = params
  const pagination = resolvePagination(params)

  const valueFilter = voteType === 'up' ? true : voteType === 'down' ? false : undefined
  const nullifiedFilter = includeNullified ? {} : { nullifiedAt: null }

  const results: UnifiedVote[] = []
  let totalHandheld = 0
  let totalPc = 0

  if (listingType === 'all' || listingType === 'handheld') {
    const where = {
      userId,
      ...(valueFilter !== undefined ? { value: valueFilter } : {}),
      ...nullifiedFilter,
      OR: buildSearchFilter(params.search, [
        'listing.game.title',
        'listing.device.modelName',
        'listing.emulator.name',
      ]),
    }

    const [count, votes] = await Promise.all([
      prisma.vote.count({ where }),
      prisma.vote.findMany({
        where,
        include: {
          listing: {
            select: {
              ...VOTED_HANDHELD_REPORT_FIELDS,
              authorId: true,
              author: { select: { name: true } },
            },
          },
        },
        orderBy:
          sortField === 'value'
            ? { value: sortDirection }
            : sortField === 'listingTitle'
              ? { listing: { game: { title: sortDirection } } }
              : { createdAt: sortDirection },
        skip: listingType === 'handheld' ? pagination.skip : undefined,
        take: listingType === 'handheld' ? pagination.take : undefined,
      }),
    ])

    totalHandheld = count
    for (const v of votes) {
      results.push({
        id: v.id,
        value: v.value,
        createdAt: v.createdAt,
        nullifiedAt: v.nullifiedAt,
        ...toVotedHandheldReport(v.listing),
        authorId: v.listing.authorId,
        authorName: v.listing.author?.name ?? null,
      })
    }
  }

  if (listingType === 'all' || listingType === 'pc') {
    const where = {
      userId,
      ...(valueFilter !== undefined ? { value: valueFilter } : {}),
      ...nullifiedFilter,
      OR: buildSearchFilter(params.search, [
        'pcListing.game.title',
        'pcListing.cpu.modelName',
        'pcListing.gpu.modelName',
        'pcListing.emulator.name',
      ]),
    }

    const [count, votes] = await Promise.all([
      prisma.pcListingVote.count({ where }),
      prisma.pcListingVote.findMany({
        where,
        include: {
          pcListing: {
            select: {
              ...VOTED_PC_REPORT_FIELDS,
              authorId: true,
              author: { select: { name: true } },
            },
          },
        },
        orderBy:
          sortField === 'value'
            ? { value: sortDirection }
            : sortField === 'listingTitle'
              ? { pcListing: { game: { title: sortDirection } } }
              : { createdAt: sortDirection },
        skip: listingType === 'pc' ? pagination.skip : undefined,
        take: listingType === 'pc' ? pagination.take : undefined,
      }),
    ])

    totalPc = count
    for (const v of votes) {
      results.push({
        id: v.id,
        value: v.value,
        createdAt: v.createdAt,
        nullifiedAt: v.nullifiedAt,
        ...toVotedPcReport(v.pcListing),
        authorId: v.pcListing.authorId,
        authorName: v.pcListing.author?.name ?? null,
      })
    }
  }

  results.sort((a, b) => {
    const dir = sortDirection === Prisma.SortOrder.asc ? 1 : -1
    if (sortField === 'listingTitle') {
      return a.game.title.localeCompare(b.game.title) * dir
    }
    if (sortField === 'value') {
      return (Number(a.value) - Number(b.value)) * dir
    }
    return (a.createdAt.getTime() - b.createdAt.getTime()) * dir
  })

  const total =
    listingType === 'all'
      ? totalHandheld + totalPc
      : listingType === 'handheld'
        ? totalHandheld
        : totalPc

  const paginatedResults =
    listingType === 'all'
      ? results.slice(pagination.skip, pagination.skip + pagination.take)
      : results

  return {
    items: paginatedResults,
    pagination: paginationResult(total, pagination),
  }
}

export async function getVotesOnAuthorListings(
  prisma: PrismaClient,
  params: GetVotesOnAuthorListingsInput,
) {
  const { authorId, voterId } = params
  const pagination = resolvePagination(params)

  const voterFilter = voterId ? { userId: voterId } : {}

  const [handheldVotes, pcVotes] = await Promise.all([
    prisma.vote.findMany({
      where: {
        listing: { authorId },
        nullifiedAt: null,
        ...voterFilter,
      },
      include: {
        user: { select: { id: true, name: true } },
        listing: {
          select: VOTED_HANDHELD_REPORT_FIELDS,
        },
      },
      orderBy: { createdAt: Prisma.SortOrder.desc },
    }),
    prisma.pcListingVote.findMany({
      where: {
        pcListing: { authorId },
        nullifiedAt: null,
        ...voterFilter,
      },
      include: {
        user: { select: { id: true, name: true } },
        pcListing: {
          select: VOTED_PC_REPORT_FIELDS,
        },
      },
      orderBy: { createdAt: Prisma.SortOrder.desc },
    }),
  ])

  const voterMap = new Map<
    string,
    {
      voterId: string
      voterName: string | null
      totalVotes: number
      upvotes: number
      downvotes: number
      votes: Omit<UnifiedVote, 'nullifiedAt' | 'authorId' | 'authorName'>[]
    }
  >()

  for (const v of handheldVotes) {
    const existing = voterMap.get(v.userId) ?? {
      voterId: v.userId,
      voterName: v.user.name,
      totalVotes: 0,
      upvotes: 0,
      downvotes: 0,
      votes: [],
    }
    existing.totalVotes++
    if (v.value) existing.upvotes++
    else existing.downvotes++
    existing.votes.push({
      id: v.id,
      value: v.value,
      createdAt: v.createdAt,
      ...toVotedHandheldReport(v.listing),
    })
    voterMap.set(v.userId, existing)
  }

  for (const v of pcVotes) {
    const existing = voterMap.get(v.userId) ?? {
      voterId: v.userId,
      voterName: v.user.name,
      totalVotes: 0,
      upvotes: 0,
      downvotes: 0,
      votes: [],
    }
    existing.totalVotes++
    if (v.value) existing.upvotes++
    else existing.downvotes++
    existing.votes.push({
      id: v.id,
      value: v.value,
      createdAt: v.createdAt,
      ...toVotedPcReport(v.pcListing),
    })
    voterMap.set(v.userId, existing)
  }

  const allVoters = [...voterMap.values()].sort(mostDownvotesFirst)
  const total = allVoters.length
  const paginatedVoters = allVoters.slice(pagination.skip, pagination.skip + pagination.take)

  const totalVotes = handheldVotes.length + pcVotes.length
  const upvotes = sumBy(allVoters, (voter) => voter.upvotes)

  return {
    items: paginatedVoters,
    summary: {
      totalVotes,
      upvotes,
      downvotes: totalVotes - upvotes,
      /** The votes of the person who voted most. */
      largestVoterVotes: Math.max(0, ...allVoters.map((voter) => voter.totalVotes)),
    },
    pagination: paginationResult(total, pagination),
  }
}

export async function analyzeVotePatterns(
  prisma: PrismaClient,
  userId: string,
): Promise<VotePatternAnalysis> {
  const nullified = { userId, nullifiedAt: { not: null } }
  const [handheldVotes, pcVotes, ...nullifiedCounts] = await Promise.all([
    prisma.vote.findMany({
      where: { userId, nullifiedAt: null },
      include: {
        listing: {
          select: {
            authorId: true,
            author: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: Prisma.SortOrder.asc },
    }),
    prisma.pcListingVote.findMany({
      where: { userId, nullifiedAt: null },
      include: {
        pcListing: {
          select: {
            authorId: true,
            author: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: Prisma.SortOrder.asc },
    }),
    prisma.vote.count({ where: nullified }),
    prisma.pcListingVote.count({ where: nullified }),
    prisma.commentVote.count({ where: nullified }),
    prisma.pcListingCommentVote.count({ where: nullified }),
  ])

  const allVotes: {
    value: boolean
    createdAt: Date
    authorId: string | null
    authorName: string | null
  }[] = []

  for (const v of handheldVotes) {
    allVotes.push({
      value: v.value,
      createdAt: v.createdAt,
      authorId: v.listing.authorId,
      authorName: v.listing.author?.name ?? null,
    })
  }
  for (const v of pcVotes) {
    allVotes.push({
      value: v.value,
      createdAt: v.createdAt,
      authorId: v.pcListing.authorId,
      authorName: v.pcListing.author?.name ?? null,
    })
  }

  allVotes.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())

  const now = new Date()
  const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

  const totalVotes = allVotes.length
  const upvotes = allVotes.filter((v) => v.value).length
  const downvotes = totalVotes - upvotes
  const votesLast24h = allVotes.filter((v) => v.createdAt >= oneDayAgo).length
  const votesLast7d = allVotes.filter((v) => v.createdAt >= sevenDaysAgo).length

  let averageVotesPerDay = 0
  if (totalVotes > 0) {
    const firstVoteDate = allVotes[0].createdAt
    const daysSinceFirst = Math.max(
      1,
      (now.getTime() - firstVoteDate.getTime()) / (24 * 60 * 60 * 1000),
    )
    averageVotesPerDay = Math.round((totalVotes / daysSinceFirst) * 100) / 100
  }

  const authorVoteMap = new Map<
    string,
    { authorName: string | null; total: number; downvotes: number }
  >()
  for (const v of allVotes) {
    if (!v.authorId) continue
    const existing = authorVoteMap.get(v.authorId) ?? {
      authorName: v.authorName,
      total: 0,
      downvotes: 0,
    }
    existing.total++
    if (!v.value) existing.downvotes++
    authorVoteMap.set(v.authorId, existing)
  }

  const targetedAuthors: TargetedAuthor[] = [...authorVoteMap.entries()]
    .map(([authorId, data]) => ({
      authorId,
      authorName: data.authorName,
      totalVotes: data.total,
      downvotes: data.downvotes,
      concentration: totalVotes > 0 ? Math.round((data.total / totalVotes) * 10000) / 100 : 0,
    }))
    .sort(mostDownvotesFirst)
    .slice(0, 20)

  const flags: VotePatternFlag[] = []

  if (allVotes.length > 10) {
    const WINDOW_MS = 5 * 60 * 1000
    for (let i = 0; i <= allVotes.length - 11; i++) {
      const windowEnd = allVotes[i].createdAt.getTime() + WINDOW_MS
      let count = 0
      for (let j = i; j < allVotes.length && allVotes[j].createdAt.getTime() <= windowEnd; j++) {
        count++
      }
      if (count > 10) {
        flags.push({
          type: 'RAPID_VOTING',
          severity: count > 20 ? 'high' : 'medium',
          description: `${count} votes within 5 minutes`,
        })
        break
      }
    }
  }

  if (downvotes > 2) {
    for (const author of targetedAuthors) {
      const downvoteConcentration = downvotes > 0 ? author.downvotes / downvotes : 0
      if (downvoteConcentration > 0.5) {
        flags.push({
          type: 'SINGLE_AUTHOR_TARGETING',
          severity: downvoteConcentration > 0.8 ? 'high' : 'medium',
          description: `${Math.round(downvoteConcentration * 100)}% of the No votes are on reports by ${author.authorName ?? 'a user without a name'} (${author.downvotes} of ${downvotes})`,
        })
        break
      }
    }
  }

  if (totalVotes > 5) {
    const downvotePercentage = downvotes / totalVotes
    if (downvotePercentage > 0.9) {
      flags.push({
        type: 'ALL_DOWNVOTES',
        severity: downvotePercentage > 0.95 ? 'high' : 'medium',
        description: `${Math.round(downvotePercentage * 100)}% of all votes are No (${downvotes} of ${totalVotes})`,
      })
    }
  }

  if (votesLast24h > 30) {
    flags.push({
      type: 'HIGH_VOLUME',
      severity: votesLast24h > 50 ? 'high' : 'medium',
      description: `${votesLast24h} votes in the last 24 hours`,
    })
  }

  return {
    summary: {
      totalVotes,
      upvotes,
      downvotes,
      nullifiedVotes: sum(nullifiedCounts),
      downvotePercentage: totalVotes > 0 ? Math.round((downvotes / totalVotes) * 10000) / 100 : 0,
      votesLast24h,
      votesLast7d,
      averageVotesPerDay,
    },
    targetedAuthors,
    flags,
  }
}
