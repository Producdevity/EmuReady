import { TRPCError } from '@trpc/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { APP_ERROR_CODES } from '@/lib/errors'
import { prisma } from '@/server/db'
import { createUserBlockService } from './user-block.service'

const mocks = vi.hoisted(() => ({
  userBlock: { findMany: vi.fn(), findFirst: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: mocks }))

async function captureError(promise: Promise<unknown>): Promise<TRPCError> {
  try {
    await promise
  } catch (error) {
    if (error instanceof TRPCError) return error
    throw error
  }
  throw new Error('Expected a TRPCError')
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.userBlock.findMany.mockResolvedValue([])
  mocks.userBlock.findFirst.mockResolvedValue(null)
})

describe('UserBlockService', () => {
  const service = () => createUserBlockService(prisma)

  it('hides nobody for anonymous viewers without querying', async () => {
    await expect(service().hiddenUserIds(undefined)).resolves.toEqual([])
    await expect(service().hiddenUserIds(null)).resolves.toEqual([])
    expect(mocks.userBlock.findMany).not.toHaveBeenCalled()
  })

  it('rejects blocking yourself', async () => {
    await expect(service().block('me', 'me')).rejects.toThrow('Cannot block yourself')
  })

  describe('assertCanInteract', () => {
    it('rejects an interaction when any content author is a block partner', async () => {
      mocks.userBlock.findFirst.mockResolvedValueOnce({ id: 'b1' })

      await expect(service().assertCanInteract('me', ['report-author', null])).rejects.toThrow(
        'Cannot interact with this user',
      )
      expect(mocks.userBlock.findFirst).toHaveBeenCalledWith({
        where: {
          OR: [
            { blockerId: 'me', blockedId: { in: ['report-author'] } },
            { blockedId: 'me', blockerId: { in: ['report-author'] } },
          ],
        },
        select: { id: true },
      })
    })

    it('allows interacting with your own content without a lookup', async () => {
      await expect(service().assertCanInteract('me', ['me', undefined])).resolves.toBeUndefined()
      expect(mocks.userBlock.findFirst).not.toHaveBeenCalled()
    })
  })

  describe('assertCanVote', () => {
    beforeEach(() => {
      mocks.userBlock.findFirst.mockResolvedValue({ id: 'block-1' })
    })

    it('lets a block partner remove a vote cast before the block', async () => {
      await service().assertCanVote('me', ['them'], { existing: true, next: true })
      await service().assertCanVote('me', ['them'], { existing: false, next: null })
      expect(mocks.userBlock.findFirst).not.toHaveBeenCalled()
    })

    it('rejects casting or changing a vote on a block partner', async () => {
      await expect(
        service().assertCanVote('me', ['them'], { existing: null, next: true }),
      ).rejects.toThrow('Cannot interact with this user')
      await expect(
        service().assertCanVote('me', ['them'], { existing: true, next: false }),
      ).rejects.toThrow('Cannot interact with this user')
    })
  })

  describe('assertReportVisible', () => {
    it('tells the viewer they blocked the author so they can unblock', async () => {
      mocks.userBlock.findMany.mockResolvedValueOnce([{ blockerId: 'me', blockedId: 'author' }])

      const error = await captureError(service().assertReportVisible('me', 'author'))

      expect(error.code).toBe('NOT_FOUND')
      expect(error.cause).toMatchObject({
        code: APP_ERROR_CODES.BLOCKED_CONTENT,
        blockedByViewer: true,
        userId: 'author',
      })
    })

    it('does not reveal that the author blocked the viewer', async () => {
      mocks.userBlock.findMany.mockResolvedValueOnce([{ blockerId: 'author', blockedId: 'me' }])

      const error = await captureError(service().assertReportVisible('me', 'author'))

      expect(error.message).toBe('This Compatibility Report is not available')
      expect(error.cause).toMatchObject({
        code: APP_ERROR_CODES.BLOCKED_CONTENT,
        blockedByViewer: false,
      })
      expect(error.cause).not.toHaveProperty('userId')
    })

    it('skips the lookup for anonymous viewers and authors viewing their own report', async () => {
      await service().assertReportVisible(undefined, 'author')
      await service().assertReportVisible('author', 'author')
      expect(mocks.userBlock.findMany).not.toHaveBeenCalled()
    })
  })
})
