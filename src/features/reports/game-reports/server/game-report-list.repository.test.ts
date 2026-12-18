import { describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { GameReportListRepository } from './game-report-list.repository'
import {
  handheldReportSelect,
  pcReportSelect,
  pcReportsWhere,
} from './persistence/game-report-list.prisma'

vi.mock('@/server/db', () => ({ prisma: {} }))

const gameId = '00000000-0000-4000-a000-000000000001'

describe('GameReportListRepository', () => {
  it('does not query verified developers for a page without authors', async () => {
    const repository = new GameReportListRepository(prisma)

    expect(await repository.verifiedDeveloperPairs([])).toEqual([])
  })

  it('keeps reports of Windows games, which the PC list pages leave out', () => {
    const where = pcReportsWhere(
      { gameId, cpuIds: [], gpuIds: [], osList: [], emulatorIds: [], performanceIds: [] },
      { id: null, role: null, permissions: null, showNsfw: false, hiddenUserIds: [] },
    )

    expect(JSON.stringify(where)).not.toContain('microsoft_windows')
  })

  it('keeps the report selects free of private author fields', () => {
    for (const select of [handheldReportSelect(), pcReportSelect()]) {
      expect(Object.keys(select.author.select).sort()).toEqual(['id', 'name', 'userBans'])
    }
  })
})
