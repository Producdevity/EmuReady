import { sumBy } from 'remeda'
import { ListingType, type Severity } from '@/schemas/common'
import {
  type GetUserVotesInput,
  type GetVotesOnAuthorListingsInput,
} from '@/schemas/voteInvestigation'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { Prisma, type PrismaClient } from '@orm/client'
import { VoteInvestigationRepository } from './vote-investigation.repository'

type UserVote = Awaited<ReturnType<VoteInvestigationRepository['userVotes']>>['votes'][number]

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
    nullifiedVotes: number
    downvotePercentage: number
    votesLast24h: number
    votesLast7d: number
    averageVotesPerDay: number
  }
  targetedAuthors: TargetedAuthor[]
  flags: VotePatternFlag[]
}

export async function getUserVotes(prisma: PrismaClient, params: GetUserVotesInput) {
  const { listingType, sortField, sortDirection } = params
  const pagination = resolvePagination(params)
  const repository = new VoteInvestigationRepository(prisma)
  const kinds = listingType === 'all' ? ListingType.options : [listingType]
  const results: UserVote[] = []
  let total = 0
  for (const kind of kinds) {
    const page = await repository.userVotes(kind, params, pagination)
    total += page.total
    for (const vote of page.votes) results.push(vote)
  }

  const dir = sortDirection === Prisma.SortOrder.asc ? 1 : -1
  results.sort((a, b) => {
    if (sortField === 'listingTitle') {
      return a.report.game.title.localeCompare(b.report.game.title) * dir
    }
    if (sortField === 'value') {
      return (Number(a.value) - Number(b.value)) * dir
    }
    return (a.createdAt.getTime() - b.createdAt.getTime()) * dir
  })

  const paginatedResults =
    listingType === 'all'
      ? results.slice(pagination.skip, pagination.skip + pagination.take)
      : results

  return {
    items: paginatedResults.map(({ id, value, createdAt, nullifiedAt, type, report }) => ({
      id,
      value,
      createdAt,
      nullifiedAt,
      type,
      ...reportDetails(report),
      authorId: report.authorId,
      authorName: report.author?.name ?? null,
    })),
    pagination: paginationResult(total, pagination),
  }
}

type AuthorVote = Awaited<ReturnType<VoteInvestigationRepository['votesOnAuthor']>>[number]
type VoterVote = Pick<UserVote, 'id' | 'value' | 'createdAt' | 'type'> &
  ReturnType<typeof reportDetails>

function reportDetails(report: AuthorVote['report']) {
  return {
    listingId: report.id,
    game: report.game,
    emulator: report.emulator.name,
    hardware:
      'device' in report
        ? brandedName(report.device)
        : `${brandedName(report.cpu)} / ${graphicsLabel(report.gpu)}`,
  }
}

function mostDownvotesFirst(
  a: Pick<TargetedAuthor, 'downvotes' | 'totalVotes'>,
  b: Pick<TargetedAuthor, 'downvotes' | 'totalVotes'>,
) {
  return b.downvotes - a.downvotes || b.totalVotes - a.totalVotes
}

export async function getVotesOnAuthorListings(
  prisma: PrismaClient,
  params: GetVotesOnAuthorListingsInput,
) {
  const pagination = resolvePagination(params)
  const votes = await new VoteInvestigationRepository(prisma).votesOnAuthor(params)
  const voterMap = new Map<
    string,
    {
      voterId: string
      voterName: string | null
      totalVotes: number
      upvotes: number
      downvotes: number
      votes: VoterVote[]
    }
  >()

  for (const { userId, user, report, id, value, createdAt, type } of votes) {
    const existing = voterMap.get(userId) ?? {
      voterId: userId,
      voterName: user.name,
      totalVotes: 0,
      upvotes: 0,
      downvotes: 0,
      votes: [],
    }
    existing.totalVotes++
    if (value) existing.upvotes++
    else existing.downvotes++
    existing.votes.push({ id, value, createdAt, type, ...reportDetails(report) })
    voterMap.set(userId, existing)
  }

  const allVoters = [...voterMap.values()].sort(mostDownvotesFirst)
  const total = allVoters.length
  const paginatedVoters = allVoters.slice(pagination.skip, pagination.skip + pagination.take)

  const upvotes = sumBy(allVoters, (voter) => voter.upvotes)
  return {
    items: paginatedVoters,
    summary: {
      totalVotes: votes.length,
      upvotes,
      downvotes: votes.length - upvotes,
      largestVoterVotes: allVoters.reduce(
        (largest, voter) => Math.max(largest, voter.totalVotes),
        0,
      ),
    },
    pagination: paginationResult(total, pagination),
  }
}

export async function analyzeVotePatterns(
  prisma: PrismaClient,
  userId: string,
): Promise<VotePatternAnalysis> {
  const repository = new VoteInvestigationRepository(prisma)
  const [allVotes, nullifiedVotes] = await Promise.all([
    repository.votesForAnalysis(userId),
    repository.nullifiedCount(userId),
  ])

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
  for (const { report, value } of allVotes) {
    if (!report.authorId) continue
    const existing = authorVoteMap.get(report.authorId) ?? {
      authorName: report.author?.name ?? null,
      total: 0,
      downvotes: 0,
    }
    existing.total++
    if (!value) existing.downvotes++
    authorVoteMap.set(report.authorId, existing)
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
          description: `${count} votes within a 5-minute window`,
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
          description: `${Math.round(downvoteConcentration * 100)}% of downvotes target ${author.authorName ?? 'unknown user'} (${author.downvotes}/${downvotes})`,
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
        description: `${Math.round(downvotePercentage * 100)}% of all votes are downvotes (${downvotes}/${totalVotes})`,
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
      nullifiedVotes,
      downvotePercentage: totalVotes > 0 ? Math.round((downvotes / totalVotes) * 10000) / 100 : 0,
      votesLast24h,
      votesLast7d,
      averageVotesPerDay,
    },
    targetedAuthors,
    flags,
  }
}
