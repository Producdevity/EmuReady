import { ListingType } from '@/schemas/common'
import {
  type GetUserVotesInput,
  type GetVotesOnAuthorListingsInput,
} from '@/schemas/voteInvestigation'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { type ResolvedPagination } from '@/server/utils/pagination'
import {
  authorVoteQuery,
  HANDHELD_AUTHOR_VOTE_SELECT,
  HANDHELD_PATTERN_SELECT,
  HANDHELD_USER_VOTE_SELECT,
  patternVoteQuery,
  PC_AUTHOR_VOTE_SELECT,
  PC_PATTERN_SELECT,
  PC_USER_VOTE_SELECT,
  userVoteQuery,
} from './persistence/vote-investigation.prisma'

function normalizeVote<Fields, Handheld, Pc>(
  row: Fields & ({ listing: Handheld } | { pcListing: Pc }),
) {
  if ('listing' in row) {
    const { listing, ...vote } = row
    return { ...vote, type: ListingType.enum.handheld, report: listing }
  }
  const { pcListing, ...vote } = row
  return { ...vote, type: ListingType.enum.pc, report: pcListing }
}

export class VoteInvestigationRepository extends PrismaRepository {
  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  async userVotes(kind: ListingType, params: GetUserVotesInput, pagination: ResolvedPagination) {
    const page = params.listingType === 'all' ? undefined : pagination
    const { where, orderBy } = userVoteQuery(kind, params)
    const query = { where, orderBy, skip: page?.skip, take: page?.take }
    const [total, rows] = await Promise.all([
      kind === 'handheld'
        ? this.prisma.vote.count({ where })
        : this.prisma.pcListingVote.count({ where }),
      kind === 'handheld'
        ? this.prisma.vote.findMany({ ...query, select: HANDHELD_USER_VOTE_SELECT })
        : this.prisma.pcListingVote.findMany({ ...query, select: PC_USER_VOTE_SELECT }),
    ])
    return { total, votes: rows.map((row) => normalizeVote(row)) }
  }

  async votesOnAuthor(params: GetVotesOnAuthorListingsInput) {
    const { handheld, pc, orderBy } = authorVoteQuery(params)
    const [handheldVotes, pcVotes] = await Promise.all([
      this.prisma.vote.findMany({ where: handheld, orderBy, select: HANDHELD_AUTHOR_VOTE_SELECT }),
      this.prisma.pcListingVote.findMany({ where: pc, orderBy, select: PC_AUTHOR_VOTE_SELECT }),
    ])
    return [...handheldVotes, ...pcVotes].map(normalizeVote)
  }

  async nullifiedCount(userId: string) {
    const where = { userId, nullifiedAt: { not: null } }
    const [handheld, pc] = await Promise.all([
      this.prisma.vote.count({ where }),
      this.prisma.pcListingVote.count({ where }),
    ])
    return handheld + pc
  }

  async votesForAnalysis(userId: string) {
    const query = patternVoteQuery(userId)
    const [handheld, pc] = await Promise.all([
      this.prisma.vote.findMany({ ...query, select: HANDHELD_PATTERN_SELECT }),
      this.prisma.pcListingVote.findMany({ ...query, select: PC_PATTERN_SELECT }),
    ])
    return [...handheld, ...pc].map(normalizeVote)
  }
}
