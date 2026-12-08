import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Prisma, TrustAction } from '@orm'
import { DeveloperVerificationRepository } from './developer-verification.repository'
import { DEVELOPER_VERIFICATION_TRUST_SOURCE } from './persistence/developer-verification.prisma'

vi.unmock('@orm')
vi.unmock('@orm/client')

const database = vi.hoisted(() => ({
  $transaction: vi.fn(),
  listingDeveloperVerification: { create: vi.fn(), delete: vi.fn() },
  pcListingDeveloperVerification: { create: vi.fn(), delete: vi.fn() },
  trustActionLog: { findMany: vi.fn(), create: vi.fn() },
  user: { update: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: database }))

const recordDeveloperVerified = vi.hoisted(() => vi.fn())
vi.mock('@/server/notifications/events/report-events', () => ({ recordDeveloperVerified }))

function prismaError(code: string) {
  return Object.assign(new Error('failed'), { code })
}

const verificationRecord = {
  id: 'verification-1',
  verifiedBy: 'developer-1',
  verifiedAt: new Date('2026-12-01T00:00:00Z'),
  notes: null,
  developer: { id: 'developer-1', name: 'Developer', profileImage: null },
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

  it('normalizes created verifications to the report id and author', async () => {
    database.pcListingDeveloperVerification.create.mockResolvedValue({
      ...verificationRecord,
      pcListingId: 'report-1',
      pcListing: { authorId: 'author-1' },
    })

    const verification = await repository.create(
      { reportType: 'pc', reportId: 'report-1', developerId: 'developer-1' },
      'notes',
    )

    expect(database.pcListingDeveloperVerification.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { pcListingId: 'report-1', verifiedBy: 'developer-1', notes: 'notes' },
      }),
    )
    expect(verification).toMatchObject({ reportId: 'report-1', authorId: 'author-1' })
  })

  it.each([
    { reportType: 'handheld' as const, key: 'listingId' },
    { reportType: 'pc' as const, key: 'pcListingId' },
  ])('reads $reportType trust history by report and developer', async ({ reportType, key }) => {
    database.trustActionLog.findMany.mockResolvedValue([])

    await repository.trustHistory('author-1', {
      reportType,
      reportId: 'report-1',
      developerId: 'developer-1',
    })

    expect(database.trustActionLog.findMany).toHaveBeenCalledWith({
      where: {
        userId: 'author-1',
        AND: [
          { metadata: { path: [key], equals: 'report-1' } },
          { metadata: { path: ['verifiedBy'], equals: 'developer-1' } },
          {
            OR: [
              { action: TrustAction.LISTING_DEVELOPER_VERIFIED },
              {
                action: TrustAction.ADMIN_ADJUSTMENT_NEGATIVE,
                metadata: { path: ['source'], equals: DEVELOPER_VERIFICATION_TRUST_SOURCE },
              },
            ],
          },
        ],
      },
      select: { action: true, weight: true },
    })
  })
})
