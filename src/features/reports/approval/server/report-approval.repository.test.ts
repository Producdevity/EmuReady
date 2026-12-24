import { describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { type Prisma } from '@orm'
import { ReportApprovalRepository } from './report-approval.repository'

const database = vi.hoisted(() => ({ $transaction: vi.fn() }))
vi.mock('@/server/db', () => ({ prisma: database }))

describe('ReportApprovalRepository.transaction', () => {
  it('refuses to nest, even when the bound client exposes transaction methods', async () => {
    database.$transaction.mockImplementation(
      async (operation: (transaction: Prisma.TransactionClient) => Promise<unknown>) =>
        operation(prisma),
    )
    const nestedOperation = vi.fn()

    await new ReportApprovalRepository(prisma).transaction(async (boundRepository) => {
      await expect(async () => boundRepository.transaction(nestedOperation)).rejects.toMatchObject({
        kind: 'INTERNAL_SERVER_ERROR',
      })
    })

    expect(database.$transaction).toHaveBeenCalledOnce()
    expect(nestedOperation).not.toHaveBeenCalled()
  })
})
