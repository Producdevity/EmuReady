import { describe, expect, it } from 'vitest'
import { handheldReportSelect, pcReportSelect, pcReportsWhere } from './game-report-list.prisma'

const gameId = '00000000-0000-4000-a000-000000000001'

describe('game report list queries', () => {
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
