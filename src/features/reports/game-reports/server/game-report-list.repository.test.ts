import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import { ApprovalStatus, PcOs, Role } from '@orm/client'
import { GameReportListRepository } from './game-report-list.repository'
import {
  handheldReportSelect,
  pcReportSelect,
  type GameReportViewer,
} from './persistence/game-report-list.prisma'

const gameId = '00000000-0000-4000-a000-000000000001'
const viewerId = '00000000-0000-4000-a000-000000000002'
const hiddenUserId = '00000000-0000-4000-a000-000000000003'
const deviceId = '00000000-0000-4000-b000-000000000001'
const cpuId = '00000000-0000-4000-b000-000000000002'

const anonymous: GameReportViewer = { userId: null, role: null, showNsfw: false, hiddenUserIds: [] }
const member: GameReportViewer = {
  userId: viewerId,
  role: Role.USER,
  showNsfw: true,
  hiddenUserIds: [hiddenUserId],
}
const moderator: GameReportViewer = { ...anonymous, userId: viewerId, role: Role.MODERATOR }

const noHandheldFilters = { gameId, deviceIds: [], emulatorIds: [], performanceIds: [] }
const noPcFilters = {
  gameId,
  cpuIds: [],
  gpuIds: [],
  osList: [],
  emulatorIds: [],
  performanceIds: [],
}

const database = {
  listing: { findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
  pcListing: { findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
  verifiedDeveloper: { findMany: vi.fn() },
}

function firstWhere(mock: ReturnType<typeof vi.fn>): string {
  return JSON.stringify(mock.mock.calls[0]?.[0]?.where)
}

describe('GameReportListRepository', () => {
  const repository = new GameReportListRepository(database as unknown as PrismaRepositoryClient)

  // The visibility builders read the clock for ban expiry.
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T00:00:00.000Z'))
    vi.clearAllMocks()
    database.listing.findMany.mockResolvedValue([])
    database.listing.count.mockResolvedValue(0)
    database.pcListing.findMany.mockResolvedValue([])
    database.pcListing.count.mockResolvedValue(0)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('handheldPage', () => {
    it('reads one page and counts every match with the same filters', async () => {
      database.listing.count.mockResolvedValue(57)

      const page = await repository.handheldPage({
        filters: { ...noHandheldFilters, deviceIds: [deviceId] },
        viewer: anonymous,
        sort: 'newest',
        skip: 20,
        take: 20,
      })

      expect(page).toEqual({ records: [], total: 57 })
      const findArgs = database.listing.findMany.mock.calls[0]?.[0]
      expect(findArgs).toMatchObject({
        where: { gameId, deviceId: { in: [deviceId] } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: 20,
        take: 20,
        select: handheldReportSelect(),
      })
      expect(database.listing.count).toHaveBeenCalledWith({ where: findArgs.where })
    })

    it('shows only approved reports, even to their author', async () => {
      await repository.handheldPage({
        filters: noHandheldFilters,
        viewer: member,
        sort: 'newest',
        skip: 0,
        take: 20,
      })

      const where = firstWhere(database.listing.findMany)
      expect(where).toContain(`"status":"${ApprovalStatus.APPROVED}"`)
      expect(where).not.toContain(ApprovalStatus.PENDING)
    })

    it('hides authors the viewer blocked or was blocked by', async () => {
      await repository.handheldPage({
        filters: noHandheldFilters,
        viewer: member,
        sort: 'newest',
        skip: 0,
        take: 20,
      })

      expect(firstWhere(database.listing.findMany)).toContain(`"in":["${hiddenUserId}"]`)
    })

    it('hides banned authors and erotic games from anonymous viewers', async () => {
      await repository.handheldPage({
        filters: noHandheldFilters,
        viewer: anonymous,
        sort: 'newest',
        skip: 0,
        take: 20,
      })

      const where = firstWhere(database.listing.findMany)
      expect(where).toContain('"userBans":{"none"')
      expect(where).toContain('"isErotic":false')
      expect(where).not.toContain(hiddenUserId)
    })

    it('shows banned authors to moderators', async () => {
      await repository.handheldPage({
        filters: noHandheldFilters,
        viewer: moderator,
        sort: 'newest',
        skip: 0,
        take: 20,
      })

      expect(firstWhere(database.listing.findMany)).not.toContain('"userBans"')
    })

    it.each([
      [
        'successRate',
        [{ successRate: 'desc' }, { voteCount: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      ],
      [
        'performance',
        [
          { performance: { rank: 'asc' } },
          { successRate: 'desc' },
          { createdAt: 'desc' },
          { id: 'desc' },
        ],
      ],
    ] as const)('orders by %s and ends on id so pages never overlap', async (sort, orderBy) => {
      await repository.handheldPage({
        filters: noHandheldFilters,
        viewer: anonymous,
        sort,
        skip: 0,
        take: 20,
      })

      expect(database.listing.findMany).toHaveBeenCalledWith(expect.objectContaining({ orderBy }))
    })
  })

  describe('pcPage', () => {
    it('filters by CPU and OS and hides banned authors from anonymous viewers', async () => {
      database.pcListing.count.mockResolvedValue(3)

      const page = await repository.pcPage({
        filters: { ...noPcFilters, cpuIds: [cpuId], osList: [PcOs.LINUX] },
        viewer: anonymous,
        sort: 'newest',
        skip: 0,
        take: 20,
      })

      expect(page.total).toBe(3)
      const findArgs = database.pcListing.findMany.mock.calls[0]?.[0]
      expect(findArgs).toMatchObject({
        where: { gameId, cpuId: { in: [cpuId] }, os: { in: [PcOs.LINUX] } },
        select: pcReportSelect(),
      })
      const where = JSON.stringify(findArgs.where)
      expect(where).toContain(`"status":"${ApprovalStatus.APPROVED}"`)
      expect(where).toContain('"userBans":{"none"')
      expect(database.pcListing.count).toHaveBeenCalledWith({ where: findArgs.where })
    })

    it('keeps reports of Windows games, which the PC list pages leave out', async () => {
      await repository.pcPage({
        filters: noPcFilters,
        viewer: anonymous,
        sort: 'newest',
        skip: 0,
        take: 20,
      })

      expect(firstWhere(database.pcListing.findMany)).not.toContain('microsoft_windows')
    })

    it('shows banned authors to moderators', async () => {
      await repository.pcPage({
        filters: noPcFilters,
        viewer: moderator,
        sort: 'newest',
        skip: 0,
        take: 20,
      })

      expect(firstWhere(database.pcListing.findMany)).not.toContain('"userBans"')
    })
  })

  describe('facet groups', () => {
    it('groups visible handheld reports by device, emulator and performance', async () => {
      database.listing.groupBy.mockResolvedValue([])

      await repository.handheldFacetGroups(gameId, member)

      const args = database.listing.groupBy.mock.calls[0]?.[0]
      expect(args).toMatchObject({
        by: ['deviceId', 'emulatorId', 'performanceId'],
        where: { gameId },
        _count: { _all: true },
      })
      expect(JSON.stringify(args.where)).toContain(`"in":["${hiddenUserId}"]`)
    })

    it('groups visible PC reports by CPU, GPU, OS, emulator and performance', async () => {
      database.pcListing.groupBy.mockResolvedValue([])

      await repository.pcFacetGroups(gameId, anonymous)

      expect(database.pcListing.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          by: ['cpuId', 'gpuId', 'os', 'emulatorId', 'performanceId'],
          where: expect.objectContaining({ gameId }),
        }),
      )
    })
  })

  it('does not query verified developers for a page without authors', async () => {
    expect(await repository.verifiedDeveloperPairs([])).toEqual([])
    expect(database.verifiedDeveloper.findMany).not.toHaveBeenCalled()
  })

  it('keeps the report selects free of private author fields', () => {
    for (const select of [handheldReportSelect(), pcReportSelect()]) {
      expect(Object.keys(select.author.select).sort()).toEqual(['id', 'name', 'userBans'])
    }
  })
})
