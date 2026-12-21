import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Prisma, TrustAction } from '@orm'
import { DeveloperVerificationRepository } from './developer-verification.repository'

const database = vi.hoisted(() => ({
  $transaction: vi.fn(),
  listingDeveloperVerification: { create: vi.fn(), delete: vi.fn() },
  pcListingDeveloperVerification: { create: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: database }))

const recordDeveloperVerified = vi.hoisted(() => vi.fn())
vi.mock('@/server/notifications/events/report-events', () => ({ recordDeveloperVerified }))

function prismaError(code: string) {
  return Object.assign(new Error('failed'), { code })
}

beforeEach(() => {
  vi.clearAllMocks()
  database.$transaction.mockImplementation(
    async (operation: (client: typeof database) => Promise<unknown>) => operation(database),
  )
})

describe('DeveloperVerificationRepository', () => {
  const repository = new DeveloperVerificationRepository(prisma)

  it('runs operations in a serializable transaction bound to the transaction client', async () => {
    const transaction = { ...database, $transaction: vi.fn() }
    database.$transaction.mockImplementationOnce(
      async (operation: (client: typeof transaction) => Promise<unknown>) => operation(transaction),
    )
    await repository.transaction(async (scoped) => {
      await scoped.recordVerified({
        reportType: 'pc',
        reportId: 'report-1',
        developerId: 'developer-1',
      })
    })

    expect(database.$transaction).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({ isolationLevel: Prisma.TransactionIsolationLevel.Serializable }),
    )
    expect(recordDeveloperVerified).toHaveBeenCalledExactlyOnceWith(transaction, {
      reportType: 'pc',
      reportId: 'report-1',
      actorId: 'developer-1',
    })
    expect(recordDeveloperVerified.mock.calls[0]?.[0]).toBe(transaction)
  })

  it('refuses to write trust outside a transaction', () => {
    expect(() =>
      repository.appendTrust({
        userId: 'author-1',
        action: TrustAction.LISTING_DEVELOPER_VERIFIED,
        weight: 14,
      }),
    ).toThrow('Developer verification trust requires a transaction')
  })

  it.each([
    { reportType: 'handheld' as const, model: database.listingDeveloperVerification },
    { reportType: 'pc' as const, model: database.pcListingDeveloperVerification },
  ])('maps a duplicate $reportType verification to a conflict', async ({ reportType, model }) => {
    model.create.mockRejectedValue(prismaError('P2002'))

    await expect(
      repository.create({ reportType, reportId: 'report-1', developerId: 'developer-1' }, null),
    ).rejects.toThrow('You have already verified this report')
  })

  it('maps a concurrently removed verification to not found', async () => {
    database.pcListingDeveloperVerification.delete.mockRejectedValue(prismaError('P2025'))

    await expect(repository.delete('pc', 'verification-1')).rejects.toThrow(
      'Verification not found',
    )
  })
})
