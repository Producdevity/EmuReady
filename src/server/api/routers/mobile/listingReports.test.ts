import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationEventType, NotificationSubjectType, ReportReason, Role } from '@orm/client'

vi.unmock('@/server/api/mobileContext')

vi.mock('@/schemas/apiAccess', () => ({
  GetApiKeyUsageSchema: {},
  CreateApiKeySchema: {},
  UpdateApiKeySchema: {},
  RevokeApiKeySchema: {},
  ListApiKeysSchema: {},
}))

vi.mock('@/server/repositories/api-keys.repository', () => ({
  ApiKeysRepository: vi.fn().mockImplementation(function MockApiKeysRepository() {
    return {}
  }),
}))

const { mobileListingReportsRouter } = await import('./listingReports')

const USER_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const LISTING_ID = '00000000-0000-4000-a000-000000000010'
const REPORT_ID = '00000000-0000-4000-a000-000000000020'

function createMockPrisma() {
  const transaction = {
    notificationEvent: { create: vi.fn().mockResolvedValue({ id: 'event-1' }) },
    listingReport: {
      create: vi.fn().mockResolvedValue({
        id: REPORT_ID,
        listingId: LISTING_ID,
        reportedById: USER_ID,
      }),
    },
  }
  const prisma = {
    $transaction: vi.fn((operation: (tx: typeof transaction) => Promise<unknown>) =>
      operation(transaction),
    ),
    notificationEvent: { create: vi.fn() },
    listing: {
      findUnique: vi.fn().mockResolvedValue({
        id: LISTING_ID,
        authorId: AUTHOR_ID,
        author: { id: AUTHOR_ID },
      }),
    },
    listingReport: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn() },
  }
  return { prisma, transaction }
}

function createCaller() {
  const { prisma, transaction } = createMockPrisma()
  return {
    caller: mobileListingReportsRouter.createCaller({
      session: {
        user: {
          id: USER_ID,
          email: 'test@test.com',
          name: 'Test User',
          role: Role.USER,
          permissions: [],
          showNsfw: false,
        },
      },
      prisma: prisma as never,
      headers: new Headers(),
      apiKey: null,
      viewerId: USER_ID,
    }),
    prisma,
    transaction,
  }
}

describe('mobileListingReportsRouter create', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('creates a report', async () => {
    const { caller, prisma, transaction } = createCaller()

    const result = await caller.create({
      listingId: LISTING_ID,
      reason: ReportReason.SPAM,
      description: '  needs review  ',
    })

    expect(result).toEqual({
      id: REPORT_ID,
      success: true,
      message: 'Report submitted successfully',
    })
    expect(prisma.listingReport.create).not.toHaveBeenCalled()
    expect(transaction.listingReport.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          listingId: LISTING_ID,
          reportedById: USER_ID,
          description: 'needs review',
        }),
      }),
    )
  })

  it('alerts moderators through an event recorded in the same transaction', async () => {
    const { caller, prisma, transaction } = createCaller()

    await caller.create({ listingId: LISTING_ID, reason: ReportReason.SPAM })

    expect(prisma.$transaction).toHaveBeenCalledTimes(1)
    expect(prisma.notificationEvent.create).not.toHaveBeenCalled()
    expect(transaction.notificationEvent.create).toHaveBeenCalledExactlyOnceWith({
      data: {
        type: NotificationEventType.ABUSE_REPORT_CREATED,
        actorId: USER_ID,
        subjectType: NotificationSubjectType.LISTING,
        subjectId: LISTING_ID,
        params: { abuseReportId: REPORT_ID },
      },
      select: { id: true },
    })
  })
})
