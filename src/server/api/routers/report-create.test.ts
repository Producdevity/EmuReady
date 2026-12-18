import { beforeEach, describe, expect, it, vi } from 'vitest'
import { REPORT_STATS_CACHE_KEYS } from '@/features/reports/server/report-caches'
import { prisma } from '@/server/db'
import { listingStatsCache } from '@/server/utils/cache/instances'
import { checkSpamContent } from '@/server/utils/spam-check'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, PcOs, Role, TrustAction } from '@orm'
import { coreRouter as handheldRouter } from './listings/core'
import { mobileListingsRouter } from './mobile/listings'
import { mobilePcListingsRouter } from './mobile/pcListings'
import { coreRouter as pcRouter } from './pcListings/core'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))
vi.mock('@/server/utils/spam-check', () => ({ checkSpamContent: vi.fn() }))
vi.mock('@/server/notifications/events/report-events', () => ({ recordReportPublished: vi.fn() }))

type Row = Record<string, unknown> & { id: string; status: ApprovalStatus }

const { AUTHOR_ID, GAME_ID, EMULATOR_ID, HARDWARE_ID, store, db } = vi.hoisted(() => {
  const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
  const GAME_ID = '00000000-0000-4000-a000-000000000010'
  const EMULATOR_ID = '00000000-0000-4000-a000-000000000011'
  const HARDWARE_ID = '00000000-0000-4000-a000-000000000012'
  const SYSTEM_ID = '00000000-0000-4000-a000-000000000013'
  const NOW = new Date('2026-12-01T00:00:00Z')

  const store = {
    listing: new Map<string, Row>(),
    pcListing: new Map<string, Row>(),
  }

  function loaded(row: Row) {
    const hardware = {
      id: HARDWARE_ID,
      modelName: 'Model',
      brand: { id: HARDWARE_ID, name: 'Brand' },
    }
    return {
      os: PcOs.LINUX,
      osVersion: 'Version',
      memorySize: 16,
      deviceId: HARDWARE_ID,
      cpuId: HARDWARE_ID,
      gpuId: null,
      ...row,
      createdAt: NOW,
      updatedAt: NOW,
      processedAt: null,
      processedNotes: null,
      processedByUserId: null,
      upvoteCount: 0,
      downvoteCount: 0,
      voteCount: 0,
      successRate: 0,
      game: {
        id: GAME_ID,
        title: 'Game',
        imageUrl: null,
        boxartUrl: null,
        bannerUrl: null,
        system: { id: SYSTEM_ID, name: 'System', key: 'system' },
      },
      device: { ...hardware, soc: null },
      cpu: hardware,
      gpu: null,
      emulator: { id: EMULATOR_ID, name: 'Emulator', logo: null },
      performance: { id: 1, label: 'Perfect', rank: 1, description: null },
      customFieldValues: [],
      developerVerifications: [],
      _count: { comments: 0, votes: 0, developerVerifications: 0 },
      author: {
        id: AUTHOR_ID,
        name: 'Author',
        profileImage: null,
        userBans: [],
        verifiedDeveloperFor: [],
      },
    }
  }

  function reports(rows: Map<string, Row>) {
    const find = async (args: { where: { id: string } }) => {
      const row = rows.get(args.where.id)
      return row ? loaded(row) : null
    }
    return {
      create: vi.fn(async (args: { data: Record<string, unknown> }) => {
        const id = `00000000-0000-4000-b000-00000000000${rows.size}`
        const { customFieldValues: _answers, ...data } = args.data
        const row = { ...data, id } as Row
        rows.set(id, row)
        return row
      }),
      findUnique: vi.fn(find),
      findFirst: vi.fn(find),
    }
  }
  const found = (record: Record<string, unknown>) => ({ findUnique: vi.fn(async () => record) })
  const empty = () => ({ findMany: vi.fn(async () => []), findUnique: vi.fn(async () => null) })
  const client = {
    user: {
      findUnique: vi.fn(async () => ({ id: AUTHOR_ID, trustScore: 0 })),
      update: vi.fn(async () => ({ id: AUTHOR_ID })),
    },
    trustActionLog: { create: vi.fn() },
    game: found({ systemId: SYSTEM_ID }),
    emulator: found({ systems: [{ id: SYSTEM_ID }] }),
    performanceScale: found({ id: 1 }),
    device: found({ id: HARDWARE_ID }),
    cpu: found({ id: HARDWARE_ID }),
    gpu: found({ id: HARDWARE_ID }),
    customFieldDefinition: empty(),
    listing: reports(store.listing),
    pcListing: reports(store.pcListing),
    vote: empty(),
    pcListingVote: empty(),
    verifiedDeveloper: { ...empty(), findFirst: vi.fn(async () => null) },
    listingDeveloperVerification: empty(),
    pcListingDeveloperVerification: empty(),
    userBan: empty(),
    userBlock: empty(),
  }
  const db = {
    ...client,
    $transaction: async <T>(operation: (tx: typeof client) => Promise<T>) => operation(client),
  }
  return { AUTHOR_ID, GAME_ID, EMULATOR_ID, HARDWARE_ID, store, db }
})
vi.mock('@/server/db', () => ({ prisma: db }))

type ReportType = 'handheld' | 'pc'

function context(role: Role, permissions: string[] = [PERMISSIONS.CREATE_LISTING]) {
  return {
    prisma,
    headers: new Headers(),
    session: {
      user: {
        id: AUTHOR_ID,
        role,
        name: 'Author',
        email: 'author@example.com',
        permissions,
        showNsfw: false,
      },
    },
    viewerId: AUTHOR_ID,
    apiKey: null,
  }
}

const common = { gameId: GAME_ID, emulatorId: EMULATOR_ID, performanceId: 1, notes: '  Runs  ' }
const handheldInput = { ...common, deviceId: HARDWARE_ID }
const pcInput = {
  ...common,
  cpuId: HARDWARE_ID,
  memorySize: 16,
  os: PcOs.LINUX,
  osVersion: '24.04',
}

const creators: Record<
  string,
  Record<ReportType, (role: Role, permissions?: string[]) => Promise<{ id: string } | null>>
> = {
  web: {
    handheld: (role, permissions) =>
      handheldRouter.createCaller(context(role, permissions)).create(handheldInput),
    pc: (role, permissions) => pcRouter.createCaller(context(role, permissions)).create(pcInput),
  },
  mobile: {
    handheld: (role, permissions) =>
      mobileListingsRouter.createCaller(context(role, permissions)).create(handheldInput),
    pc: (role, permissions) =>
      mobilePcListingsRouter.createCaller(context(role, permissions)).create(pcInput),
  },
}

function storedReports(reportType: ReportType) {
  return [...(reportType === 'handheld' ? store.listing : store.pcListing).values()]
}

beforeEach(() => {
  vi.clearAllMocks()
  store.listing.clear()
  store.pcListing.clear()
  listingStatsCache.clear()
})

describe.each(['web', 'mobile'])('%s report creation', (client) => {
  describe.each(['handheld', 'pc'] as const)('%s', (reportType) => {
    const createAs = creators[client]![reportType]

    it('stores a report from a regular user as waiting for review', async () => {
      const created = await createAs(Role.USER)
      const [stored] = storedReports(reportType)
      expect(created?.id).toBe(stored?.id)
      expect(stored).toMatchObject({ status: ApprovalStatus.PENDING, notes: 'Runs' })
    })

    it('refuses users without permission to create reports', async () => {
      await expect(createAs(Role.USER, [])).rejects.toMatchObject({ code: 'FORBIDDEN' })
      expect(storedReports(reportType)).toHaveLength(0)
    })

    it('approves a report from an author at once', async () => {
      await createAs(Role.AUTHOR)
      const [stored] = storedReports(reportType)
      expect(stored).toMatchObject({
        status: ApprovalStatus.APPROVED,
        processedByUserId: AUTHOR_ID,
        processedNotes: 'Auto-approved (Author or higher role)',
      })
    })

    it('allows a second report for the same game, hardware and emulator', async () => {
      await createAs(Role.USER)
      await createAs(Role.USER)
      expect(storedReports(reportType)).toHaveLength(2)
    })

    it('rewards the author and clears the cached report statistics', async () => {
      const statsKey = REPORT_STATS_CACHE_KEYS[reportType]
      listingStatsCache.set(statsKey, { pending: 0, approved: 0, rejected: 0, total: 0 })
      const created = await createAs(Role.USER)
      expect(db.trustActionLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: AUTHOR_ID,
          action: TrustAction.LISTING_CREATED,
          metadata:
            reportType === 'handheld' ? { listingId: created?.id } : { pcListingId: created?.id },
        }),
      })
      expect(listingStatsCache.has(statsKey)).toBe(false)
    })

    it('stores nothing when the notes are rejected as spam', async () => {
      vi.mocked(checkSpamContent).mockRejectedValueOnce(new Error('Spam detected'))
      await expect(createAs(Role.USER)).rejects.toThrow('Spam detected')
      expect(storedReports(reportType)).toHaveLength(0)
    })
  })
})
