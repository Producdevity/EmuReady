import { type ReportWhere } from '@/features/reports/server/report-visibility.policy'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { buildShadowBanFilter } from '@/server/utils/query-builders'
import { type Role } from '@orm/client'
import { withoutDeletedText } from './comment-visibility'
import {
  COMMENT_VOTE_STATE_SELECT,
  HANDHELD_COMMENT_CONTEXT_SELECT,
  HANDHELD_COMMENT_INCLUDE,
  type HandheldComment,
  PC_COMMENT_CONTEXT_SELECT,
  PC_COMMENT_INCLUDE,
  PC_COMMENT_VOTE_STATE_SELECT,
  type PcComment,
  PIN_RESULT_SELECT,
} from './persistence/report-comment.prisma'
import { type NewComment, ReportCommentStore } from './report-comment.store'

const STORED_COMMENT_FIELDS = {
  id: true,
  userId: true,
  parentId: true,
  deletedAt: true,
  score: true,
} as const

const THREAD_NODE_FIELDS = { id: true, parentId: true, userId: true } as const

const CLEARED_PIN = { pinnedCommentId: null, pinnedByUserId: null, pinnedAt: null }

export class HandheldCommentStore extends ReportCommentStore<HandheldComment> {
  readonly reportType = 'handheld'
  readonly reportIdKey = 'listingId'
  readonly spamEntityType = 'comment'

  protected withClient(prisma: PrismaRepositoryClient) {
    return new HandheldCommentStore(prisma)
  }

  report(where: ReportWhere) {
    return this.prisma.listing.findFirst({
      where,
      select: HANDHELD_COMMENT_CONTEXT_SELECT,
    })
  }

  async comment(commentId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId, listing: NOT_DELETED },
      select: { ...STORED_COMMENT_FIELDS, listingId: true },
    })
    return comment && { ...comment, reportId: comment.listingId }
  }

  threadNodes(reportId: string) {
    return this.prisma.comment.findMany({
      where: { listingId: reportId },
      select: THREAD_NODE_FIELDS,
    })
  }

  async threadComments(reportId: string, viewerRole: Role | undefined) {
    const comments = await this.prisma.comment.findMany({
      where: { listingId: reportId, user: buildShadowBanFilter(viewerRole) },
      include: HANDHELD_COMMENT_INCLUDE,
    })
    return comments.map(withoutDeletedText)
  }

  async viewerVotes(reportId: string, viewerId: string) {
    const votes = await this.prisma.commentVote.findMany({
      where: { userId: viewerId, comment: { listingId: reportId }, nullifiedAt: null },
      select: { commentId: true, value: true },
    })
    return new Map(votes.map((vote) => [vote.commentId, vote.value]))
  }

  async votesOn(commentIds: string[], userId: string) {
    const votes = await this.prisma.commentVote.findMany({
      where: { userId, commentId: { in: commentIds }, nullifiedAt: null },
      select: { commentId: true, value: true },
    })
    return new Map(votes.map((vote) => [vote.commentId, vote.value]))
  }

  create(comment: NewComment) {
    return this.prisma.comment.create({
      data: {
        content: comment.content,
        userId: comment.userId,
        listingId: comment.reportId,
        parentId: comment.parentId,
      },
      include: HANDHELD_COMMENT_INCLUDE,
    })
  }

  updateContent(commentId: string, content: string) {
    return this.prisma.comment.update({
      where: { id: commentId, deletedAt: null },
      data: { content, isEdited: true },
      include: HANDHELD_COMMENT_INCLUDE,
    })
  }

  async softDelete(commentId: string) {
    await this.prisma.comment.update({ where: { id: commentId }, data: { deletedAt: new Date() } })
  }

  async unpinIfPinned(commentId: string) {
    const unpinned = await this.prisma.listing.updateMany({
      where: { pinnedCommentId: commentId },
      data: CLEARED_PIN,
    })
    return unpinned.count > 0
  }

  pin(reportId: string, commentId: string, userId: string) {
    return this.prisma.listing.update({
      where: { id: reportId },
      data: { pinnedCommentId: commentId, pinnedByUserId: userId, pinnedAt: new Date() },
      select: PIN_RESULT_SELECT,
    })
  }

  async unpin(reportId: string) {
    await this.prisma.listing.update({ where: { id: reportId }, data: CLEARED_PIN })
  }

  findVote(userId: string, commentId: string) {
    return this.prisma.commentVote.findUnique({
      where: { userId_commentId: { userId, commentId } },
      select: COMMENT_VOTE_STATE_SELECT,
    })
  }

  async createVote(userId: string, commentId: string, value: boolean) {
    await this.prisma.commentVote.create({ data: { userId, commentId, value } })
  }

  async changeVote(userId: string, commentId: string, value: boolean) {
    await this.prisma.commentVote.update({
      where: { userId_commentId: { userId, commentId } },
      data: { value },
    })
  }

  async deleteVote(userId: string, commentId: string) {
    await this.prisma.commentVote.delete({ where: { userId_commentId: { userId, commentId } } })
  }

  async changeScore(commentId: string, change: number) {
    const comment = await this.prisma.comment.update({
      where: { id: commentId },
      data: { score: { increment: change } },
      select: { score: true },
    })
    return comment.score
  }
}

export class PcCommentStore extends ReportCommentStore<PcComment> {
  readonly reportType = 'pc'
  readonly reportIdKey = 'pcListingId'
  readonly spamEntityType = 'pcComment'

  protected withClient(prisma: PrismaRepositoryClient) {
    return new PcCommentStore(prisma)
  }

  report(where: ReportWhere) {
    return this.prisma.pcListing.findFirst({
      where,
      select: PC_COMMENT_CONTEXT_SELECT,
    })
  }

  async comment(commentId: string) {
    const comment = await this.prisma.pcListingComment.findUnique({
      where: { id: commentId, pcListing: NOT_DELETED },
      select: { ...STORED_COMMENT_FIELDS, pcListingId: true },
    })
    return comment && { ...comment, reportId: comment.pcListingId }
  }

  threadNodes(reportId: string) {
    return this.prisma.pcListingComment.findMany({
      where: { pcListingId: reportId },
      select: THREAD_NODE_FIELDS,
    })
  }

  async threadComments(reportId: string, viewerRole: Role | undefined) {
    const comments = await this.prisma.pcListingComment.findMany({
      where: { pcListingId: reportId, user: buildShadowBanFilter(viewerRole) },
      include: PC_COMMENT_INCLUDE,
    })
    return comments.map(withoutDeletedText)
  }

  async viewerVotes(reportId: string, viewerId: string) {
    const votes = await this.prisma.pcListingCommentVote.findMany({
      where: { userId: viewerId, comment: { pcListingId: reportId }, nullifiedAt: null },
      select: { commentId: true, value: true },
    })
    return new Map(votes.map((vote) => [vote.commentId, vote.value]))
  }

  async votesOn(commentIds: string[], userId: string) {
    const votes = await this.prisma.pcListingCommentVote.findMany({
      where: { userId, commentId: { in: commentIds }, nullifiedAt: null },
      select: { commentId: true, value: true },
    })
    return new Map(votes.map((vote) => [vote.commentId, vote.value]))
  }

  create(comment: NewComment) {
    return this.prisma.pcListingComment.create({
      data: {
        content: comment.content,
        userId: comment.userId,
        pcListingId: comment.reportId,
        parentId: comment.parentId,
      },
      include: PC_COMMENT_INCLUDE,
    })
  }

  updateContent(commentId: string, content: string) {
    return this.prisma.pcListingComment.update({
      where: { id: commentId, deletedAt: null },
      data: { content, isEdited: true },
      include: PC_COMMENT_INCLUDE,
    })
  }

  async softDelete(commentId: string) {
    await this.prisma.pcListingComment.update({
      where: { id: commentId },
      data: { deletedAt: new Date() },
    })
  }

  async unpinIfPinned(commentId: string) {
    const unpinned = await this.prisma.pcListing.updateMany({
      where: { pinnedCommentId: commentId },
      data: CLEARED_PIN,
    })
    return unpinned.count > 0
  }

  pin(reportId: string, commentId: string, userId: string) {
    return this.prisma.pcListing.update({
      where: { id: reportId },
      data: { pinnedCommentId: commentId, pinnedByUserId: userId, pinnedAt: new Date() },
      select: PIN_RESULT_SELECT,
    })
  }

  async unpin(reportId: string) {
    await this.prisma.pcListing.update({ where: { id: reportId }, data: CLEARED_PIN })
  }

  findVote(userId: string, commentId: string) {
    return this.prisma.pcListingCommentVote.findUnique({
      where: { userId_commentId: { userId, commentId } },
      select: PC_COMMENT_VOTE_STATE_SELECT,
    })
  }

  async createVote(userId: string, commentId: string, value: boolean) {
    await this.prisma.pcListingCommentVote.create({ data: { userId, commentId, value } })
  }

  async changeVote(userId: string, commentId: string, value: boolean) {
    await this.prisma.pcListingCommentVote.update({
      where: { userId_commentId: { userId, commentId } },
      data: { value },
    })
  }

  async deleteVote(userId: string, commentId: string) {
    await this.prisma.pcListingCommentVote.delete({
      where: { userId_commentId: { userId, commentId } },
    })
  }

  async changeScore(commentId: string, change: number) {
    const comment = await this.prisma.pcListingComment.update({
      where: { id: commentId },
      data: { score: { increment: change } },
      select: { score: true },
    })
    return comment.score
  }
}
