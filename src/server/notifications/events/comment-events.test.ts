import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationEventType, NotificationSubjectType, type Prisma } from '@orm/client'
import { recordCommentCreated, recordCommentVoted } from './comment-events'

const create = vi.fn()
const createMany = vi.fn()
const tx = { notificationEvent: { create, createMany } } as unknown as Prisma.TransactionClient

beforeEach(() => {
  vi.clearAllMocks()
  create.mockResolvedValue({ id: 'event-1' })
  createMany.mockResolvedValue({ count: 1 })
})

describe('recordCommentCreated', () => {
  it('records LISTING_COMMENTED on the report for a top-level comment', async () => {
    await recordCommentCreated(tx, {
      listingType: 'handheld',
      reportId: 'listing-1',
      commentId: 'comment-1',
      parentId: null,
      userId: 'commenter-1',
    })
    expect(create).toHaveBeenCalledWith({
      data: {
        type: NotificationEventType.LISTING_COMMENTED,
        actorId: 'commenter-1',
        subjectType: NotificationSubjectType.LISTING,
        subjectId: 'listing-1',
        params: { commentId: 'comment-1' },
      },
      select: { id: true },
    })
  })

  it('records COMMENT_REPLIED with the parent comment for a reply', async () => {
    await recordCommentCreated(tx, {
      listingType: 'pc',
      reportId: 'pc-listing-1',
      commentId: 'reply-1',
      parentId: 'comment-1',
      userId: 'replier-1',
    })
    expect(create).toHaveBeenCalledWith({
      data: {
        type: NotificationEventType.COMMENT_REPLIED,
        actorId: 'replier-1',
        subjectType: NotificationSubjectType.PC_LISTING,
        subjectId: 'pc-listing-1',
        params: { commentId: 'reply-1', parentId: 'comment-1' },
      },
      select: { id: true },
    })
  })
})

describe('recordCommentVoted', () => {
  it('records COMMENT_VOTED for a new vote, keyed by voter and comment', async () => {
    await recordCommentVoted(tx, {
      listingType: 'pc',
      commentId: 'comment-1',
      userId: 'voter-1',
      action: 'created',
      value: true,
    })
    expect(createMany).toHaveBeenCalledWith({
      data: {
        type: NotificationEventType.COMMENT_VOTED,
        actorId: 'voter-1',
        subjectType: NotificationSubjectType.PC_COMMENT,
        subjectId: 'comment-1',
        params: { value: true },
        dedupeKey: 'COMMENT_VOTED:PC_COMMENT:comment-1:voter-1',
      },
      skipDuplicates: true,
    })
  })

  it('records COMMENT_VOTED on a Handheld Report comment', async () => {
    await recordCommentVoted(tx, {
      listingType: 'handheld',
      commentId: 'comment-1',
      userId: 'voter-1',
      action: 'created',
      value: false,
    })
    expect(createMany).toHaveBeenCalledWith({
      data: {
        type: NotificationEventType.COMMENT_VOTED,
        actorId: 'voter-1',
        subjectType: NotificationSubjectType.COMMENT,
        subjectId: 'comment-1',
        params: { value: false },
        dedupeKey: 'COMMENT_VOTED:COMMENT:comment-1:voter-1',
      },
      skipDuplicates: true,
    })
  })

  it.each(['updated', 'deleted'] as const)('records nothing when a vote is %s', async (action) => {
    await recordCommentVoted(tx, {
      listingType: 'handheld',
      commentId: 'comment-1',
      userId: 'voter-1',
      action,
      value: false,
    })
    expect(createMany).not.toHaveBeenCalled()
  })
})
