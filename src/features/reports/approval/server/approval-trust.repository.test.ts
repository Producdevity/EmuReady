import { describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { ApprovalTrustRepository } from './approval-trust.repository'

const database = vi.hoisted(() => ({
  trustActionLog: { createMany: vi.fn() },
  user: { update: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: database }))

describe('ApprovalTrustRepository.appendReconciliation', () => {
  it('fails without appending history when the author no longer exists', async () => {
    const error = Object.assign(new Error('Missing author'), { code: 'P2025' })
    database.user.update.mockRejectedValueOnce(error)

    await expect(
      new ApprovalTrustRepository(prisma).appendReconciliation('author-1', []),
    ).rejects.toThrow('author-1')

    expect(database.trustActionLog.createMany).not.toHaveBeenCalled()
  })
})
