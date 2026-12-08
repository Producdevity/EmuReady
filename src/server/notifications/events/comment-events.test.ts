import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationEventType, NotificationSubjectType, type Prisma } from '@orm/client'
import { recordCommentVoted } from './comment-events'

const create = vi.fn()
const tx = { notificationEvent: { create } } as unknown as Prisma.TransactionClient

beforeEach(() => {
  vi.clearAllMocks()
  create.mockResolvedValue({ id: 'event-1' })
})

describe('recordCommentVoted', () => {
  it('records COMMENT_VOTED for a new vote', async () => {
    await recordCommentVoted(tx, {
      listingType: 'pc',
      commentId: 'comment-1',
      userId: 'voter-1',
      action: 'created',
      value: true,
    })
    expect(create).toHaveBeenCalledWith({
      data: {
        type: NotificationEventType.COMMENT_VOTED,
        actorId: 'voter-1',
        subjectType: NotificationSubjectType.PC_COMMENT,
        subjectId: 'comment-1',
        params: { value: true },
      },
      select: { id: true },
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
    expect(create).not.toHaveBeenCalled()
  })
})
