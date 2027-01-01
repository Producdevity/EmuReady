import { beforeEach, describe, expect, it, vi } from 'vitest'
import { REPORT_STATS_CACHE_KEYS } from '@/features/reports/server/report-caches'
import { prisma } from '@/server/db'
import { listingStatsCache } from '@/server/utils/cache/instances'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs, Role, TrustAction } from '@orm'
import { coreRouter as handheldRouter } from './listings/core'
import { coreRouter as pcRouter } from './pcListings/core'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))
vi.mock('@/server/utils/spam-check', () => ({
  SpamCheckService: class {
    check = vi.fn()
  },
}))
vi.mock('@/server/notifications/events/report-events', () => ({ recordReportPublished: vi.fn() }))

const ids = vi.hoisted(() => ({
  author: '00000000-0000-4000-a000-000000000002',
  game: '00000000-0000-4000-a000-000000000010',
  emulator: '00000000-0000-4000-a000-000000000011',
  hardware: '00000000-0000-4000-a000-000000000012',
  system: '00000000-0000-4000-a000-000000000013',
  report: '00000000-0000-4000-b000-000000000001',
}))

const db = vi.hoisted(() => {
  const found = (record: object) => ({ findUnique: vi.fn(async () => record) })
  const reports = () => ({
    create: vi.fn(async (args: { data: object }) => ({ ...args.data, id: ids.report })),
  })
  const client = {
    user: {
      findUnique: vi.fn(async () => ({ id: ids.author, trustScore: 0 })),
      update: vi.fn(async () => ({ id: ids.author })),
    },
    trustActionLog: { create: vi.fn() },
    game: found({ systemId: ids.system }),
    emulator: found({ systems: [{ id: ids.system }] }),
    performanceScale: found({ id: 1 }),
    device: found({ id: ids.hardware }),
    cpu: found({ id: ids.hardware }),
    customFieldDefinition: { findMany: vi.fn(async () => []) },
    listing: reports(),
    pcListing: reports(),
  }
  return {
    ...client,
    $transaction: <T>(operation: (tx: typeof client) => Promise<T>) => operation(client),
  }
})
vi.mock('@/server/db', () => ({ prisma: db }))

function context(role: Role) {
  return {
    prisma,
    headers: new Headers(),
    session: {
      user: {
        id: ids.author,
        role,
        name: 'Author',
        email: 'author@example.com',
        permissions: [PERMISSIONS.CREATE_LISTING],
        showNsfw: false,
      },
    },
  }
}

const input = { gameId: ids.game, emulatorId: ids.emulator, performanceId: 1, notes: '  Runs  ' }

const kinds = [
  {
    kind: 'handheld',
    reports: db.listing,
    metadata: { listingId: ids.report },
    createAs: (role: Role) =>
      handheldRouter.createCaller(context(role)).create({ ...input, deviceId: ids.hardware }),
  },
  {
    kind: 'pc',
    reports: db.pcListing,
    metadata: { pcListingId: ids.report },
    createAs: (role: Role) =>
      pcRouter.createCaller(context(role)).create({
        ...input,
        cpuId: ids.hardware,
        memorySize: 16,
        os: PcOs.LINUX,
        osVersion: '24.04',
      }),
  },
] as const

beforeEach(() => {
  vi.clearAllMocks()
  listingStatsCache.clear()
})

describe.each(kinds)('creating a $kind report', ({ kind, reports, metadata, createAs }) => {
  it('lets the report of a regular user wait for review', async () => {
    await createAs(Role.USER)

    expect(reports.create.mock.lastCall?.[0].data).toMatchObject({
      status: ApprovalStatus.PENDING,
      notes: 'Runs',
    })
  })

  it('approves the report of an author at once', async () => {
    await createAs(Role.AUTHOR)

    expect(reports.create.mock.lastCall?.[0].data).toMatchObject({
      status: ApprovalStatus.APPROVED,
      processedByUserId: ids.author,
      processedNotes: 'Auto-approved (Author or higher role)',
    })
  })

  it('rewards the author and clears the cached report statistics', async () => {
    const statsKey = REPORT_STATS_CACHE_KEYS[kind]
    listingStatsCache.set(statsKey, { pending: 0, approved: 0, rejected: 0, total: 0 })

    await createAs(Role.USER)

    expect(db.trustActionLog.create).toHaveBeenCalledExactlyOnceWith({
      data: expect.objectContaining({
        userId: ids.author,
        action: TrustAction.LISTING_CREATED,
        metadata,
      }),
    })
    expect(listingStatsCache.has(statsKey)).toBe(false)
  })
})
