import { type z } from 'zod'
import { type ReportBlockGuard } from '@/features/reports/shared/report-blocks'
import { AppError, ResourceError } from '@/lib/errors'
import { type ListingType } from '@/schemas/common'
import { canOpenReport } from '@/server/policies/report-visibility.policy'
import { assertCanVoteOnReports } from '@/server/policies/report-vote.policy'
import { isPrismaError, PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { checkSpamContent } from '@/server/utils/spam-check'
import { roleIncludesRole } from '@/utils/permission-system'
import { canDeleteComment, canEditComment } from '@/utils/permissions'
import { AuditAction, type PrismaClient, Role } from '@orm/client'
import { buildCommentThread, flatCommentThread } from './comment-thread'
import { hiddenCommentSubtreeIds, threadAuthorIds } from './comment-visibility'
import { commentVoteChange } from './comment-vote-change'
import {
  type HandheldComment,
  type PcComment,
  type ReportCommentContext,
} from './persistence/report-comment.prisma'
import {
  type ReportCommentStore,
  type StoredComment,
  type ThreadComment,
} from './report-comment.store'
import { HandheldCommentStore, PcCommentStore } from './report-comment.stores'
import type {
  CommentThreadPageSchema,
  CommentVoteResultSchema,
} from '../shared/report-comment.schemas'

interface CommentViewer {
  id?: string | null
  role?: Role | null
}

interface CommentActor {
  id: string
  role: Role
}

interface CreateCommentInput {
  reportId: string
  content: string
  actor: CommentActor
  parentId?: string | null
  challengeMode: 'challenge' | 'block'
  humanVerificationToken?: string
  headers?: Headers
}

function rejectDeletedComment(error: unknown): never {
  if (isPrismaError(error, PRISMA_ERROR_CODES.RECORD_NOT_FOUND)) {
    return ResourceError.comment.cannotEditDeleted()
  }
  throw error
}

export class ReportCommentService<Comment extends ThreadComment> {
  constructor(
    private readonly store: ReportCommentStore<Comment>,
    private readonly blocks: ReportBlockGuard,
    private readonly prisma: PrismaClient,
  ) {}

  private get reportType(): ListingType {
    return this.store.reportType
  }

  async thread(
    reportId: string,
    viewer: CommentViewer,
    page: z.output<typeof CommentThreadPageSchema>,
  ) {
    const visible = await this.visibleComments(reportId, viewer)
    const thread = buildCommentThread(visible.comments, {
      sortBy: page.sortBy,
      pin: visible.report,
    })
    const end = page.limit === undefined ? undefined : page.offset + page.limit
    return {
      comments: thread.comments.slice(page.offset, end),
      pinnedComment: thread.pinnedComment,
      total: thread.comments.length,
      hasMore: end !== undefined && end < thread.comments.length,
    }
  }

  async flatThread(reportId: string, viewer: CommentViewer) {
    const visible = await this.visibleComments(reportId, viewer)
    const comments = flatCommentThread(visible.comments)
    const pinned = visible.report.pinnedCommentId
      ? comments.find((comment) => comment.id === visible.report.pinnedCommentId)
      : undefined
    const pinnedBy = visible.report.pinnedByUser

    return {
      comments,
      _count: { comments: comments.length },
      pinnedComment: pinned
        ? {
            comment: pinned,
            isReply: pinned.parentId !== null,
            parentId: pinned.parentId,
            pinnedBy: pinnedBy ? { id: pinnedBy.id, name: pinnedBy.name } : null,
            pinnedAt: visible.report.pinnedAt,
          }
        : null,
    }
  }

  async votesOn(commentIds: string[], userId: string): Promise<Record<string, boolean | null>> {
    const votes = await this.store.votesOn(commentIds, userId)
    return Object.fromEntries(commentIds.map((id) => [id, votes.get(id) ?? null]))
  }

  async create(input: CreateCommentInput): Promise<Comment> {
    const report = await this.requireVisibleReport(input.reportId, input.actor)
    const userId = input.actor.id
    const parentId = input.parentId ?? null
    let replyChainAuthorIds: string[] = []
    if (parentId) {
      const parent = await this.store.comment(parentId)
      if (parent?.reportId !== input.reportId) return ResourceError.comment.parentNotFound()
      replyChainAuthorIds = threadAuthorIds(await this.store.threadNodes(input.reportId), parentId)
    }

    await this.blocks.assertCanInteract(userId, [report.authorId, ...replyChainAuthorIds])
    if (!(await this.store.userExists(userId))) {
      return ResourceError.user.notInDatabase(userId)
    }
    await checkSpamContent({
      prisma: this.prisma,
      userId,
      content: input.content,
      entityType: this.store.spamEntityType,
      challengeMode: input.challengeMode,
      humanVerificationToken: input.humanVerificationToken,
      headers: input.headers,
    })

    const comment = {
      reportId: input.reportId,
      userId,
      content: input.content,
      parentId,
    }
    return this.store.transaction(async (store) => {
      const created = await store.create(comment)
      await store.recordCreated({ ...comment, id: created.id })
      return created
    })
  }

  async edit(input: { commentId: string; content: string; actor: CommentActor }): Promise<Comment> {
    const comment = await this.requireComment(input.commentId)
    if (comment.deletedAt) return ResourceError.comment.cannotEditDeleted()
    if (!canEditComment(input.actor.role, comment.userId, input.actor.id)) {
      return ResourceError.comment.noPermission('edit')
    }
    return this.store.updateContent(input.commentId, input.content).catch(rejectDeletedComment)
  }

  async delete(input: { commentId: string; actor: CommentActor }): Promise<{ id: string }> {
    const comment = await this.requireComment(input.commentId)
    if (comment.deletedAt) return ResourceError.comment.alreadyDeleted()
    if (!canDeleteComment(input.actor.role, comment.userId, input.actor.id)) {
      return ResourceError.comment.noPermission('delete')
    }

    const wasPinned = await this.store.transaction(async (store) => {
      await store.softDelete(input.commentId)
      return store.unpinIfPinned(input.commentId)
    })
    if (wasPinned) {
      this.store.audit({
        actorId: input.actor.id,
        action: AuditAction.UNPIN,
        commentId: input.commentId,
        reportId: comment.reportId,
        metadata: { reason: 'comment_deleted' },
      })
    }
    return { id: input.commentId }
  }

  async pin(input: {
    reportId: string
    commentId: string
    replaceExisting: boolean
    actor: CommentActor
  }) {
    const comment = await this.requireComment(input.commentId)
    if (comment.deletedAt) return ResourceError.comment.alreadyDeleted()
    if (comment.reportId !== input.reportId) {
      return AppError.badRequest('Comment does not belong to this report')
    }
    const report = await this.requireVisibleReport(input.reportId, input.actor)
    if (!(await this.canManagePins(input.actor, report))) {
      return ResourceError.comment.noPermission('pin')
    }
    if (report.pinnedCommentId && report.pinnedCommentId !== comment.id && !input.replaceExisting) {
      return ResourceError.comment.alreadyPinned()
    }

    const pinned = await this.store.pin(report.id, comment.id, input.actor.id)
    this.store.audit({
      actorId: input.actor.id,
      action: AuditAction.PIN,
      commentId: comment.id,
      reportId: report.id,
      metadata: { previousPinnedCommentId: report.pinnedCommentId },
    })
    return pinned
  }

  async unpin(input: { reportId: string; actor: CommentActor }): Promise<{ success: true }> {
    const report = await this.requireVisibleReport(input.reportId, input.actor)
    if (!report.pinnedCommentId) return ResourceError.comment.notPinned()
    if (!(await this.canManagePins(input.actor, report))) {
      return ResourceError.comment.noPermission('unpin')
    }

    await this.store.unpin(report.id)
    this.store.audit({
      actorId: input.actor.id,
      action: AuditAction.UNPIN,
      commentId: report.pinnedCommentId,
      reportId: report.id,
    })
    return { success: true }
  }

  async vote(
    input: { commentId: string; value: boolean | null },
    voter: CommentActor,
  ): Promise<z.output<typeof CommentVoteResultSchema>> {
    const voterId = voter.id
    assertCanVoteOnReports({ isBanned: await this.store.isBanned(voterId) })
    const comment = await this.requireComment(input.commentId)
    const report = await this.requireVisibleReport(comment.reportId, voter)

    return this.store.transaction(async (store) => {
      const replyChainAuthorIds = threadAuthorIds(await store.threadNodes(report.id), comment.id)
      const previousValue = await store.findVote(voterId, comment.id)
      await this.blocks.assertCanVote(voterId, [report.authorId, ...replyChainAuthorIds], {
        existing: previousValue,
        next: input.value,
      })

      const change = commentVoteChange(previousValue, input.value)
      if (!change) return { userVote: null, score: comment.score }

      const score = await store.changeScore(comment.id, change.scoreChange)
      if (change.action === 'created') await store.createVote(voterId, comment.id, change.value)
      else if (change.action === 'updated')
        await store.changeVote(voterId, comment.id, change.value)
      else await store.deleteVote(voterId, comment.id)
      await store.recordVoted({ ...change, comment, voterId, previousValue, score })

      return { userVote: change.action === 'deleted' ? null : change.value, score }
    })
  }

  private async visibleComments(reportId: string, viewer: CommentViewer) {
    const report = await this.requireVisibleReport(reportId, viewer)
    const viewerId = viewer.id ?? undefined
    if (viewerId) await this.blocks.assertReportVisible(viewerId, report.authorId)

    const [comments, hiddenUserIds, votes] = await Promise.all([
      this.store.threadComments(reportId, viewer.role ?? undefined),
      this.blocks.hiddenUserIds(viewerId),
      viewerId ? this.store.viewerVotes(reportId, viewerId) : new Map<string, boolean>(),
    ])
    const hidden =
      hiddenUserIds.length > 0
        ? hiddenCommentSubtreeIds(await this.store.threadNodes(reportId), hiddenUserIds)
        : new Set<string>()

    return {
      report,
      comments: comments
        .filter((comment) => !hidden.has(comment.id))
        .map((comment) => ({ ...comment, userVote: votes.get(comment.id) ?? null })),
    }
  }

  private async canManagePins(actor: CommentActor, report: ReportCommentContext): Promise<boolean> {
    if (roleIncludesRole(actor.role, Role.MODERATOR)) return true
    if (actor.role !== Role.DEVELOPER || !report.emulatorId) return false
    return this.store.isVerifiedDeveloper(actor.id, report.emulatorId)
  }

  private async requireReport(reportId: string): Promise<ReportCommentContext> {
    const report = await this.store.report(reportId)
    return report ?? ResourceError.report(this.reportType).notFound()
  }

  /** The report, unless the viewer may not open it: then it does not exist for them. */
  private async requireVisibleReport(
    reportId: string,
    viewer: CommentViewer,
  ): Promise<ReportCommentContext> {
    const report = await this.requireReport(reportId)
    const visible = await canOpenReport(report, viewer, (userId) =>
      this.store.isVerifiedDeveloper(userId, report.emulatorId),
    )
    return visible ? report : ResourceError.report(this.reportType).notFound()
  }

  private async requireComment(commentId: string): Promise<StoredComment> {
    const comment = await this.store.comment(commentId)
    return comment ?? ResourceError.comment.notFound()
  }
}

export function createReportCommentService(
  prisma: PrismaClient,
  reportType: 'handheld',
  blocks: ReportBlockGuard,
): ReportCommentService<HandheldComment>
export function createReportCommentService(
  prisma: PrismaClient,
  reportType: 'pc',
  blocks: ReportBlockGuard,
): ReportCommentService<PcComment>
export function createReportCommentService(
  prisma: PrismaClient,
  reportType: ListingType,
  blocks: ReportBlockGuard,
) {
  return reportType === 'handheld'
    ? new ReportCommentService(new HandheldCommentStore(prisma), blocks, prisma)
    : new ReportCommentService(new PcCommentStore(prisma), blocks, prisma)
}
