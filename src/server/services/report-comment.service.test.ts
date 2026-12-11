import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { PRISMA_ERROR_CODES } from '@/server/utils/prisma-errors'
import { Role } from '@orm'
import { ReportCommentService } from './report-comment.service'

const mocks = vi.hoisted(() => {
  const models = {
    comment: { findUnique: vi.fn(), update: vi.fn() },
    listing: { updateMany: vi.fn() },
    pcListingComment: { findUnique: vi.fn(), update: vi.fn() },
    pcListing: { updateMany: vi.fn() },
  }
  return { ...models, $transaction: vi.fn(), logAudit: vi.fn() }
})
vi.mock('@/server/db', () => ({ prisma: mocks }))
vi.mock('@/server/services/audit.service', () => ({ logAudit: mocks.logAudit }))

const author = { id: 'author', role: Role.USER }
const stranger = { id: 'stranger', role: Role.USER }
const moderator = { id: 'moderator', role: Role.MODERATOR }

const service = new ReportCommentService(prisma)

const reports = [
  {
    report: 'Handheld Report',
    comments: mocks.comment,
    pins: mocks.listing,
    reportField: { listingId: 'report-1' },
    edit: service.editHandheld.bind(service),
    remove: service.deleteHandheld.bind(service),
  },
  {
    report: 'PC Report',
    comments: mocks.pcListingComment,
    pins: mocks.pcListing,
    reportField: { pcListingId: 'report-1' },
    edit: service.editPc.bind(service),
    remove: service.deletePc.bind(service),
  },
]

beforeEach(() => {
  vi.resetAllMocks()
  mocks.$transaction.mockImplementation((run: (tx: typeof mocks) => unknown) => run(mocks))
})

describe.each(reports)('comments on a $report', (target) => {
  function store(overrides: { deletedAt?: Date } = {}) {
    target.comments.findUnique.mockResolvedValue({
      userId: 'author',
      deletedAt: overrides.deletedAt ?? null,
      ...target.reportField,
    })
    target.pins.updateMany.mockResolvedValue({ count: 0 })
  }

  it.each([author, moderator])('marks a comment as edited for $id', async (actor) => {
    store()
    await target.edit({ commentId: 'comment-1', content: 'Runs at 60 FPS', actor })

    expect(target.comments.update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        where: { id: 'comment-1', deletedAt: null },
        data: { content: 'Runs at 60 FPS', isEdited: true },
      }),
    )
  })

  it.each([author, moderator])('keeps the row of a comment deleted by $id', async (actor) => {
    store()
    await target.remove({ commentId: 'comment-1', actor })

    expect(target.comments.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: 'comment-1' },
      data: { deletedAt: expect.any(Date) },
    })
    expect(mocks.logAudit).not.toHaveBeenCalled()
  })

  it('unpins a deleted comment and records it', async () => {
    store()
    target.pins.updateMany.mockResolvedValue({ count: 1 })
    await target.remove({ commentId: 'comment-1', actor: author })

    expect(target.pins.updateMany).toHaveBeenCalledExactlyOnceWith({
      where: { pinnedCommentId: 'comment-1' },
      data: { pinnedCommentId: null, pinnedByUserId: null, pinnedAt: null },
    })
    expect(mocks.logAudit).toHaveBeenCalledExactlyOnceWith(
      prisma,
      expect.objectContaining({
        actorId: 'author',
        entityId: 'comment-1',
        metadata: { ...target.reportField, reason: 'comment_deleted' },
      }),
    )
  })

  it('refuses other users', async () => {
    store()

    await expect(
      target.edit({ commentId: 'comment-1', content: 'Changed', actor: stranger }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(target.remove({ commentId: 'comment-1', actor: stranger })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    expect(target.comments.update).not.toHaveBeenCalled()
  })

  it('refuses changes to a comment that is already deleted', async () => {
    store({ deletedAt: new Date('2026-12-01') })

    await expect(
      target.edit({ commentId: 'comment-1', content: 'Changed', actor: author }),
    ).rejects.toThrow('Cannot edit a deleted comment')
    await expect(target.remove({ commentId: 'comment-1', actor: author })).rejects.toThrow(
      'Comment is already deleted',
    )
    expect(target.comments.update).not.toHaveBeenCalled()
  })

  it('refuses an edit when the comment is deleted just before the update', async () => {
    store()
    target.comments.update.mockRejectedValue(
      Object.assign(new Error('Record not found'), { code: PRISMA_ERROR_CODES.RECORD_NOT_FOUND }),
    )

    await expect(
      target.edit({ commentId: 'comment-1', content: 'Changed', actor: author }),
    ).rejects.toThrow('Cannot edit a deleted comment')
  })

  it('refuses a comment that does not exist', async () => {
    target.comments.findUnique.mockResolvedValue(null)

    await expect(target.remove({ commentId: 'comment-1', actor: author })).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})
