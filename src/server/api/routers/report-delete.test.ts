import { beforeEach, describe, expect, it, vi } from 'vitest'
import { REPORT_STATS_CACHE_KEYS } from '@/server/cache/report-caches'
import { prisma } from '@/server/db'
import { listingStatsCache } from '@/server/utils/cache/instances'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm'
import { coreRouter as handheldRouter } from './listings/core'
import { mobileListingsRouter } from './mobile/listings'
import { mobilePcListingsRouter } from './mobile/pcListings'
import { coreRouter as pcRouter } from './pcListings/core'

vi.unmock('@orm')
vi.unmock('@orm/client')
vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')
vi.unmock('@/server/api/mobileContext')
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const REPORT_ID = '00000000-0000-4000-a000-000000000001'
const AUTHOR_ID = '00000000-0000-4000-a000-000000000002'
const OTHER_ID = '00000000-0000-4000-a000-000000000003'
const CATALOG_ID = '00000000-0000-4000-a000-000000000004'

const store = vi.hoisted(() => ({
  listing: new Map<string, Record<string, unknown>>(),
  pcListing: new Map<string, Record<string, unknown>>(),
}))

const db = vi.hoisted(() => {
  function table(rows: Map<string, Record<string, unknown>>) {
    return {
      findUnique: vi.fn(async (args: { where: { id: string } }) => rows.get(args.where.id) ?? null),
      delete: vi.fn(async (args: { where: { id: string } }) => {
        const row = rows.get(args.where.id)
        rows.delete(args.where.id)
        return row
      }),
    }
  }
  const client = { listing: table(store.listing), pcListing: table(store.pcListing) }
  return {
    ...client,
    $transaction: async <T>(operation: (tx: typeof client) => Promise<T>) => operation(client),
  }
})
vi.mock('@/server/db', () => ({ prisma: db }))

type ReportType = 'handheld' | 'pc'

function seed(reportType: ReportType, status: ApprovalStatus) {
  const common = {
    id: REPORT_ID,
    status,
    authorId: AUTHOR_ID,
    gameId: CATALOG_ID,
    emulatorId: CATALOG_ID,
  }
  if (reportType === 'handheld') store.listing.set(REPORT_ID, { ...common, deviceId: CATALOG_ID })
  else store.pcListing.set(REPORT_ID, { ...common, cpuId: CATALOG_ID, gpuId: null })
}

function stored(reportType: ReportType) {
  return (reportType === 'handheld' ? store.listing : store.pcListing).has(REPORT_ID)
}

function context(actor: { id: string; permissions: string[] }) {
  return {
    prisma,
    headers: new Headers(),
    session: {
      user: {
        id: actor.id,
        role: Role.USER,
        name: 'Actor',
        email: 'actor@example.com',
        permissions: actor.permissions,
        showNsfw: false,
      },
    },
    viewerId: actor.id,
    apiKey: null,
  }
}

type Actor = Parameters<typeof context>[0]
const deleters: Record<string, Record<ReportType, (actor: Actor) => Promise<unknown>>> = {
  web: {
    handheld: (actor) => handheldRouter.createCaller(context(actor)).delete({ id: REPORT_ID }),
    pc: (actor) => pcRouter.createCaller(context(actor)).delete({ id: REPORT_ID }),
  },
  mobile: {
    handheld: (actor) =>
      mobileListingsRouter.createCaller(context(actor)).delete({ id: REPORT_ID }),
    pc: (actor) => mobilePcListingsRouter.createCaller(context(actor)).delete({ id: REPORT_ID }),
  },
}

const author = { id: AUTHOR_ID, permissions: [] }
const otherUser = { id: OTHER_ID, permissions: [] }
const moderator = { id: OTHER_ID, permissions: [PERMISSIONS.DELETE_ANY_LISTING] }

beforeEach(() => {
  store.listing.clear()
  store.pcListing.clear()
  listingStatsCache.clear()
})

describe.each(['web', 'mobile'])('%s report deletion', (client) => {
  describe.each(['handheld', 'pc'] as const)('%s', (reportType) => {
    const deleteAs = deleters[client]![reportType]

    it('lets the author delete a report waiting for review', async () => {
      seed(reportType, ApprovalStatus.PENDING)
      await expect(deleteAs(author)).resolves.toEqual({ id: REPORT_ID })
      expect(stored(reportType)).toBe(false)
    })

    it.each([ApprovalStatus.APPROVED, ApprovalStatus.REJECTED])(
      'keeps a %s report when its author tries to delete it',
      async (status) => {
        seed(reportType, status)
        await expect(deleteAs(author)).rejects.toThrow('while it is waiting for review')
        expect(stored(reportType)).toBe(true)
      },
    )

    it.each([ApprovalStatus.PENDING, ApprovalStatus.APPROVED, ApprovalStatus.REJECTED])(
      'lets a permission holder delete a %s report',
      async (status) => {
        seed(reportType, status)
        await expect(deleteAs(moderator)).resolves.toEqual({ id: REPORT_ID })
        expect(stored(reportType)).toBe(false)
      },
    )

    it('keeps the report when another user tries to delete it', async () => {
      seed(reportType, ApprovalStatus.PENDING)
      await expect(deleteAs(otherUser)).rejects.toThrow('only delete your own')
      expect(stored(reportType)).toBe(true)
    })

    it('reports a missing report as not found', async () => {
      await expect(deleteAs(moderator)).rejects.toThrow('not found')
    })

    it('clears the cached report statistics', async () => {
      seed(reportType, ApprovalStatus.APPROVED)
      const statsKey = REPORT_STATS_CACHE_KEYS[reportType]
      listingStatsCache.set(statsKey, { pending: 0, approved: 1, rejected: 0, total: 1 })
      await deleteAs(moderator)
      expect(listingStatsCache.has(statsKey)).toBe(false)
    })
  })
})
