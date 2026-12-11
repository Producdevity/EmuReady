import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import {
  hiddenCommentSubtreeIds,
  threadAuthorIds,
  withoutDeletedText,
} from '@/server/utils/comment-visibility'
import { buildShadowBanFilter } from '@/server/utils/query-builders'
import { type Prisma, type Role } from '@orm/client'
import { BaseRepository } from './base.repository'

export class CommentsRepository extends BaseRepository {
  private readonly userBlocks = createUserBlockService(this.prisma)

  static readonly selects = {
    threadPinContext: {
      id: true,
      emulatorId: true,
      pinnedCommentId: true,
      pinnedAt: true,
      pinnedByUser: { select: { id: true, name: true, profileImage: true, role: true } },
    } satisfies Prisma.ListingSelect,
  } as const

  static readonly includes = {
    thread: {
      user: { select: { id: true, name: true, profileImage: true, role: true } },
    } satisfies Prisma.CommentInclude,

    default: {
      user: { select: { id: true, name: true, profileImage: true } },
      votes: { select: { id: true, value: true, userId: true } },
      _count: { select: { votes: true } },
    } satisfies Prisma.CommentInclude,

    minimal: {
      user: { select: { id: true, name: true, profileImage: true } },
    } satisfies Prisma.CommentInclude,

    withListing: {
      user: { select: { id: true, name: true, profileImage: true } },
      listing: {
        select: {
          id: true,
          gameId: true,
          emulatorId: true,
          pinnedCommentId: true,
          pinnedByUserId: true,
        },
      },
    } satisfies Prisma.CommentInclude,
  } as const

  async listByListing(
    listingId: string,
    userRole?: Role,
    viewerId?: string,
  ): Promise<Prisma.CommentGetPayload<{ include: typeof CommentsRepository.includes.default }>[]> {
    const [comments, hiddenUserIds] = await Promise.all([
      this.prisma.comment.findMany({
        where: { listingId, user: buildShadowBanFilter(userRole) },
        include: CommentsRepository.includes.default,
        orderBy: { createdAt: this.sortOrder },
      }),
      this.userBlocks.hiddenUserIds(viewerId),
      this.assertThreadVisible(listingId, viewerId),
    ])
    if (hiddenUserIds.length === 0) return comments.map(withoutDeletedText)

    const hiddenCommentIds = await this.hiddenThreadCommentIds(listingId, hiddenUserIds)
    const hiddenUsers = new Set(hiddenUserIds)
    return comments
      .filter((comment) => !hiddenCommentIds.has(comment.id))
      .map((comment) => ({
        ...withoutDeletedText(comment),
        votes: comment.votes.filter((vote) => !hiddenUsers.has(vote.userId)),
      }))
  }

  async threadPinContext(listingId: string) {
    return this.prisma.listing.findUnique({
      where: { id: listingId },
      select: CommentsRepository.selects.threadPinContext,
    })
  }

  async listThread(listingId: string, options: { viewerRole?: Role; viewerId?: string }) {
    const [comments, hiddenUserIds, votes] = await Promise.all([
      this.prisma.comment.findMany({
        where: { listingId, user: buildShadowBanFilter(options.viewerRole) },
        include: CommentsRepository.includes.thread,
      }),
      this.userBlocks.hiddenUserIds(options.viewerId),
      options.viewerId
        ? this.prisma.commentVote.findMany({
            where: { userId: options.viewerId, comment: { listingId } },
            select: { commentId: true, value: true },
          })
        : Promise.resolve([]),
      this.assertThreadVisible(listingId, options.viewerId),
    ])

    const hiddenCommentIds = await this.hiddenThreadCommentIds(listingId, hiddenUserIds)
    const votesByComment = new Map(votes.map((vote) => [vote.commentId, vote.value]))
    return comments
      .filter((comment) => !hiddenCommentIds.has(comment.id))
      .map((comment) => ({
        ...withoutDeletedText(comment),
        userVote: votesByComment.get(comment.id) ?? null,
      }))
  }

  // A block that hides the report also hides its comments.
  private async assertThreadVisible(listingId: string, viewerId: string | undefined) {
    if (!viewerId) return
    const report = await this.prisma.listing.findUnique({
      where: { id: listingId },
      select: { authorId: true },
    })
    await this.userBlocks.assertReportVisible(viewerId, report?.authorId ?? null)
  }

  async commentTargets(listingId: string, parentId?: string | null) {
    const [listing, parent, authorIds] = await Promise.all([
      this.prisma.listing.findUnique({ where: { id: listingId }, select: { authorId: true } }),
      parentId
        ? this.prisma.comment.findUnique({
            where: { id: parentId },
            select: { listingId: true, userId: true },
          })
        : Promise.resolve(null),
      parentId ? this.replyChainAuthorIds(listingId, parentId) : Promise.resolve([]),
    ])
    return { listing, parent, threadAuthorIds: authorIds }
  }

  /** Authors of `commentId` and every comment above it. */
  async replyChainAuthorIds(listingId: string, commentId: string) {
    return threadAuthorIds(await this.threadSkeleton(listingId), commentId)
  }

  // List queries drop banned authors' comments, so subtrees are resolved on the whole thread.
  private async hiddenThreadCommentIds(listingId: string, hiddenUserIds: readonly string[]) {
    if (hiddenUserIds.length === 0) return new Set<string>()
    return hiddenCommentSubtreeIds(await this.threadSkeleton(listingId), hiddenUserIds)
  }

  private threadSkeleton(listingId: string) {
    return this.prisma.comment.findMany({
      where: { listingId },
      select: { id: true, parentId: true, userId: true },
    })
  }

  async byId(id: string): Promise<Prisma.CommentGetPayload<{
    include: typeof CommentsRepository.includes.withListing
  }> | null> {
    return this.prisma.comment.findUnique({
      where: { id },
      include: CommentsRepository.includes.withListing,
    })
  }

  async userExists(userId: string): Promise<boolean> {
    const user = await this.handleDatabaseOperation(
      () => this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } }),
      'User',
    )

    return user !== null
  }

  async create(data: Prisma.CommentCreateInput): Promise<MinimalComment> {
    return this.handleDatabaseOperation(
      () =>
        this.prisma.comment.create({
          data,
          include: CommentsRepository.includes.minimal,
        }),
      'Comment',
    )
  }

  async createForListing(input: {
    content: string
    userId: string
    listingId: string
    parentId?: string
  }): Promise<MinimalComment> {
    return this.create({
      content: input.content,
      user: { connect: { id: input.userId } },
      listing: { connect: { id: input.listingId } },
      ...(input.parentId ? { parent: { connect: { id: input.parentId } } } : {}),
    })
  }

  async update(
    id: string,
    data: Prisma.CommentUpdateInput,
  ): Promise<Prisma.CommentGetPayload<{ include: typeof CommentsRepository.includes.minimal }>> {
    return this.prisma.comment.update({
      where: { id },
      data,
      include: CommentsRepository.includes.minimal,
    })
  }

  /**
   * Soft delete a comment
   */
  async delete(id: string): Promise<void> {
    await this.prisma.comment.update({
      where: { id },
      data: { deletedAt: new Date() },
    })
  }
}

export type MinimalComment = Prisma.CommentGetPayload<{
  include: typeof CommentsRepository.includes.minimal
}>
