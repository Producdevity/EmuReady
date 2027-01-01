import { PrismaRepository } from '@/server/persistence/prisma.repository'
import { type Prisma } from '@orm/client'
import {
  COMMENT_VOTE_SELECT,
  HANDHELD_VOTE_SELECT,
  PC_VOTE_SELECT,
  VOTER_ROLE_SELECT,
  type VoteRecord,
  votesForNullification,
} from './persistence/vote-nullification.prisma'
import { recountCommentScores, recountReportVotes } from './vote-counts'

const BATCH_SIZE = 100

type VoteTarget =
  { target: 'report'; authorId: string | null } | { target: 'comment'; authorId: string }

type Vote = Pick<VoteRecord, 'id' | 'value'> & VoteTarget & { targetId: string }

function toVote(row: VoteRecord): Vote {
  const { id, value } = row
  if ('comment' in row) {
    return { id, value, target: 'comment', targetId: row.commentId, authorId: row.comment.userId }
  }
  const report = 'listing' in row ? row.listing : row.pcListing
  return { id, value, target: 'report', targetId: report.id, authorId: report.authorId }
}

export type VoteGroups = Awaited<ReturnType<VoteNullificationRepository['findVotes']>>

interface VoteTable {
  updateMany(args: {
    where: { id: { in: string[] } }
    data: { nullifiedAt: Date | null }
  }): Promise<{ count: number }>
}

async function updateBatches(table: VoteTable, votes: Vote[], nullifiedAt: Date | null) {
  for (let offset = 0; offset < votes.length; offset += BATCH_SIZE) {
    const ids = votes.slice(offset, offset + BATCH_SIZE).map((vote) => vote.id)
    await table.updateMany({ where: { id: { in: ids } }, data: { nullifiedAt } })
  }
}

function targetIds(votes: Vote[]) {
  return votes.map((vote) => vote.targetId)
}

export class VoteNullificationRepository extends PrismaRepository {
  constructor(tx: Prisma.TransactionClient) {
    super(tx)
  }

  async voterRole(userId: string) {
    const voter = await this.prisma.user.findUnique({
      where: { id: userId },
      select: VOTER_ROLE_SELECT,
    })
    return voter?.role ?? null
  }

  async findVotes(userId: string, restore: boolean, includeCommentVotes: boolean) {
    const where = votesForNullification(userId, restore)
    const comments = { where, select: COMMENT_VOTE_SELECT }
    const [handheld, pc, handheldComments, pcComments] = await Promise.all([
      this.prisma.vote.findMany({ where, select: HANDHELD_VOTE_SELECT }),
      this.prisma.pcListingVote.findMany({ where, select: PC_VOTE_SELECT }),
      includeCommentVotes ? this.prisma.commentVote.findMany(comments) : [],
      includeCommentVotes ? this.prisma.pcListingCommentVote.findMany(comments) : [],
    ])
    return {
      handheldVotes: handheld.map(toVote),
      pcVotes: pc.map(toVote),
      commentVotes: handheldComments.map(toVote),
      pcCommentVotes: pcComments.map(toVote),
    }
  }

  async setNullifiedAt(groups: VoteGroups, nullifiedAt: Date | null) {
    await Promise.all([
      updateBatches(this.prisma.vote, groups.handheldVotes, nullifiedAt),
      updateBatches(this.prisma.pcListingVote, groups.pcVotes, nullifiedAt),
      updateBatches(this.prisma.commentVote, groups.commentVotes, nullifiedAt),
      updateBatches(this.prisma.pcListingCommentVote, groups.pcCommentVotes, nullifiedAt),
    ])
  }

  async recount(groups: VoteGroups) {
    const [handheld, pc, handheldComments, pcComments] = await Promise.all([
      recountReportVotes(this.prisma, 'handheld', targetIds(groups.handheldVotes)),
      recountReportVotes(this.prisma, 'pc', targetIds(groups.pcVotes)),
      recountCommentScores(this.prisma, 'handheld', targetIds(groups.commentVotes)),
      recountCommentScores(this.prisma, 'pc', targetIds(groups.pcCommentVotes)),
    ])
    return {
      listingsRecalculated: handheld + pc,
      commentsRecalculated: handheldComments + pcComments,
    }
  }
}
