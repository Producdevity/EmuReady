import { describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { PcOs, Role } from '@orm/client'
import { GameReportsRepository } from './game-reports.repository'
import { GameReportsService } from './game-reports.service'
import {
  type GameReportPageRecord,
  type PcGameReportPageRecord,
} from './persistence/game-reports.prisma'
import { encodeGameReportsCursor, GetGameReportsPageSchema } from '../shared/game-reports.schemas'

vi.mock('@/server/db', () => ({ prisma: {} }))

const gameId = '00000000-0000-4000-a000-000000000001'
const viewerId = '00000000-0000-4000-a000-000000000002'
const viewer = { id: viewerId, role: Role.USER, permissions: [], showNsfw: false }
const visitor = { id: null, role: null, permissions: null, showNsfw: null }
const hiddenUserIds = ['00000000-0000-4000-a000-000000000003']

function reportId(index: number): string {
  return `00000000-0000-4000-a000-${String(index).padStart(12, '0')}`
}

function record(index: number, createdAt: string): GameReportPageRecord {
  return {
    id: reportId(index),
    deviceId: '00000000-0000-4000-b000-000000000001',
    emulatorId: '00000000-0000-4000-c000-000000000001',
    notes: index % 2 === 0 ? null : `Report ${index}`,
    createdAt: new Date(createdAt),
    upvoteCount: index,
    downvoteCount: 1,
    device: { modelName: 'Odin 2', brand: { name: 'AYN' } },
    emulator: { name: 'Eden' },
    performance: { label: 'Perfect', rank: 1 },
  }
}

// Five reports share one timestamp so that page boundaries fall inside a tie.
const tied = '2026-11-02T00:00:00.000Z'
const rows = [
  record(1, '2026-11-03T00:00:00.000Z'),
  ...[2, 3, 4, 5, 6].map((index) => record(index, tied)),
  record(7, '2026-11-01T00:00:00.000Z'),
]

function newestFirst(left: GameReportPageRecord, right: GameReportPageRecord): number {
  const byDate = right.createdAt.getTime() - left.createdAt.getTime()
  if (byDate !== 0) return byDate
  return right.id < left.id ? -1 : right.id > left.id ? 1 : 0
}

function setup(data: GameReportPageRecord[]) {
  const repository = new GameReportsRepository(prisma)
  const userBlocks = new UserBlockRepository(prisma)
  const readHiddenUserIds = vi.spyOn(userBlocks, 'hiddenUserIds').mockResolvedValue(hiddenUserIds)
  const pageByGame = vi.spyOn(repository, 'pageByGame').mockImplementation(async (input) => {
    const after = input.after
    return [...data]
      .sort(newestFirst)
      .filter(
        (row) =>
          !after ||
          row.createdAt < after.createdAt ||
          (row.createdAt.getTime() === after.createdAt.getTime() && row.id < after.id),
      )
      .slice(0, input.take)
  })
  return { service: new GameReportsService(repository, userBlocks), pageByGame, readHiddenUserIds }
}

async function collectPages(service: GameReportsService, limit: number) {
  const pages: string[][] = []
  let cursor: string | undefined
  do {
    const input = GetGameReportsPageSchema.parse({ gameId, limit, cursor })
    const page = await service.page(input, viewer)
    pages.push(page.items.map((item) => item.id))
    cursor = page.nextCursor ?? undefined
  } while (cursor && pages.length <= rows.length)
  return pages
}

describe('GameReportsService.page', () => {
  it.each([1, 2, 3, 4, 6, 7, 50])(
    'returns every report exactly once in order with a page size of %i',
    async (limit) => {
      const run = setup(rows)
      const pages = await collectPages(run.service, limit)
      const expected = [...rows].sort(newestFirst).map((row) => row.id)

      expect(pages.flat()).toEqual(expected)
      expect(pages).toHaveLength(Math.ceil(rows.length / limit))
      expect(pages.slice(0, -1).every((page) => page.length === limit)).toBe(true)
    },
  )

  it('ends without a cursor when the last page is exactly full', async () => {
    const run = setup(rows)
    const page = await run.service.page(
      GetGameReportsPageSchema.parse({ gameId, limit: rows.length }),
      viewer,
    )

    expect(page.items).toHaveLength(rows.length)
    expect(page.nextCursor).toBeNull()
  })

  it('returns an empty page without a cursor for a game without reports', async () => {
    const run = setup([])
    const page = await run.service.page(GetGameReportsPageSchema.parse({ gameId }), viewer)

    expect(page).toEqual({ items: [], nextCursor: null })
  })

  it('asks for one extra row and passes the viewer and hidden authors through', async () => {
    const run = setup(rows)
    await run.service.page(GetGameReportsPageSchema.parse({ gameId }), viewer)

    expect(run.pageByGame).toHaveBeenCalledWith({
      gameId,
      viewer,
      hiddenUserIds,
      after: undefined,
      take: 21,
    })
  })

  it('skips the block lookup for a signed-out viewer', async () => {
    const run = setup(rows)
    await run.service.page(GetGameReportsPageSchema.parse({ gameId }), visitor)

    expect(run.readHiddenUserIds).not.toHaveBeenCalled()
    expect(run.pageByGame).toHaveBeenCalledWith(
      expect.objectContaining({ viewer: visitor, hiddenUserIds: [] }),
    )
  })

  it('maps vote counts to the field names the app already reads', async () => {
    const run = setup([record(3, tied)])
    const page = await run.service.page(GetGameReportsPageSchema.parse({ gameId }), viewer)

    expect(page.items[0]).toEqual({
      id: reportId(3),
      deviceId: '00000000-0000-4000-b000-000000000001',
      emulatorId: '00000000-0000-4000-c000-000000000001',
      notes: 'Report 3',
      createdAt: new Date(tied),
      upVotes: 3,
      downVotes: 1,
      successRate: calculateWilsonScore(3, 1),
      device: { modelName: 'Odin 2', brand: { name: 'AYN' } },
      emulator: { name: 'Eden' },
      performance: { label: 'Perfect', rank: 1 },
    })
  })
})

describe('GameReportsService.pcPage', () => {
  const pcRecord: PcGameReportPageRecord = {
    id: reportId(8),
    cpuId: '00000000-0000-4000-b000-000000000002',
    gpuId: null,
    emulatorId: '00000000-0000-4000-c000-000000000001',
    os: PcOs.LINUX,
    notes: null,
    createdAt: new Date(tied),
    upvoteCount: 4,
    downvoteCount: 0,
    cpu: { modelName: 'Ryzen 5 5600', brand: { name: 'AMD' } },
    gpu: null,
    emulator: { name: 'Eden' },
    performance: { label: 'Great', rank: 2 },
  }

  it('pages PC reports with the same cursor and maps their hardware', async () => {
    const repository = new GameReportsRepository(prisma)
    const userBlocks = new UserBlockRepository(prisma)
    vi.spyOn(userBlocks, 'hiddenUserIds').mockResolvedValue(hiddenUserIds)
    const pcPageByGame = vi
      .spyOn(repository, 'pcPageByGame')
      .mockResolvedValue([pcRecord, { ...pcRecord, id: reportId(9) }])
    const service = new GameReportsService(repository, userBlocks)

    const page = await service.pcPage(GetGameReportsPageSchema.parse({ gameId, limit: 1 }), viewer)

    expect(pcPageByGame).toHaveBeenCalledWith({
      gameId,
      viewer,
      hiddenUserIds,
      after: undefined,
      take: 2,
    })
    expect(page.items).toEqual([
      {
        id: reportId(8),
        cpuId: '00000000-0000-4000-b000-000000000002',
        gpuId: null,
        emulatorId: '00000000-0000-4000-c000-000000000001',
        os: PcOs.LINUX,
        notes: null,
        createdAt: new Date(tied),
        upVotes: 4,
        downVotes: 0,
        successRate: calculateWilsonScore(4, 0),
        cpu: { modelName: 'Ryzen 5 5600', brand: { name: 'AMD' } },
        gpu: null,
        emulator: { name: 'Eden' },
        performance: { label: 'Great', rank: 2 },
      },
    ])
    expect(page.nextCursor).toBe(encodeGameReportsCursor(pcRecord))
  })
})
