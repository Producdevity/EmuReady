import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handheldReportListWhere } from '@/features/reports/server/report-list-where'
import { prisma } from '@/server/db'
import { Prisma, Role } from '@orm/client'
import { GameReportsRepository } from './game-reports.repository'
import { GAME_REPORT_PAGE_SELECT } from './persistence/game-reports.prisma'

const database = vi.hoisted(() => ({ listing: { findMany: vi.fn() } }))
vi.mock('@/server/db', () => ({ prisma: database }))

const gameId = '00000000-0000-4000-a000-000000000001'
const viewerId = '00000000-0000-4000-a000-000000000002'
const viewer = { id: viewerId, role: Role.USER, permissions: [], showNsfw: false }
const visitor = { id: null, role: null, permissions: null, showNsfw: null }
const hiddenUserIds = ['00000000-0000-4000-a000-000000000003']
const cursor = {
  createdAt: new Date('2026-11-01T12:00:00.000Z'),
  id: '00000000-0000-4000-a000-000000000004',
}
const orderBy = [{ createdAt: Prisma.SortOrder.desc }, { id: Prisma.SortOrder.desc }]

describe('GameReportsRepository.pageByGame', () => {
  const repository = new GameReportsRepository(prisma)

  // The list where reads the clock for the active-block filter, so expected and actual must share it.
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T00:00:00.000Z'))
    vi.clearAllMocks()
    database.listing.findMany.mockResolvedValue([])
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('reads the first page with the legacy visibility rules and the slim select', async () => {
    await repository.pageByGame({ gameId, viewer, hiddenUserIds, after: undefined, take: 21 })

    expect(database.listing.findMany).toHaveBeenCalledWith({
      where: handheldReportListWhere({ gameId, viewer, showNsfw: false }, hiddenUserIds),
      orderBy,
      take: 21,
      select: GAME_REPORT_PAGE_SELECT,
    })
  })

  it('continues strictly after the cursor, breaking createdAt ties by id', async () => {
    await repository.pageByGame({
      gameId,
      viewer: visitor,
      hiddenUserIds: [],
      after: cursor,
      take: 3,
    })

    const visible = handheldReportListWhere({ gameId, viewer: visitor }, [])
    expect(database.listing.findMany).toHaveBeenCalledWith({
      where: {
        ...visible,
        AND: [
          ...(Array.isArray(visible.AND) ? visible.AND : []),
          {
            OR: [
              { createdAt: { lt: cursor.createdAt } },
              { createdAt: cursor.createdAt, id: { lt: cursor.id } },
            ],
          },
        ],
      },
      orderBy,
      take: 3,
      select: GAME_REPORT_PAGE_SELECT,
    })
  })

  it('does not select the game, author, SoC or counts that the legacy contract repeats', () => {
    for (const relation of ['game', 'author', '_count']) {
      expect(GAME_REPORT_PAGE_SELECT).not.toHaveProperty(relation)
    }
    expect(GAME_REPORT_PAGE_SELECT.device.select).not.toHaveProperty('soc')
  })
})
