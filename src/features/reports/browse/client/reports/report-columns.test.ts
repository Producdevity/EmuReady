import { describe, expect, it } from 'vitest'
import { fitColumns, MAX_COLUMNS, REPORT_COLUMNS } from './report-columns'

const defaults = REPORT_COLUMNS.handheld.signedIn.filter(
  (column) => column.defaultVisible !== false,
)

function keysThatFit(width: number) {
  return fitColumns(defaults, width).map((column) => column.key)
}

describe('fitColumns', () => {
  it('shows every default column on a wide screen, in their own order', () => {
    expect(keysThatFit(872)).toEqual([
      'game',
      'device',
      'emulator',
      'rating',
      'helpful',
      'user',
      'date',
    ])
  })

  it('keeps the device longest beside the first three', () => {
    expect(keysThatFit(558)).toEqual(['game', 'device', 'rating', 'date'])
  })

  it('prefers a column that someone added to the default ones', () => {
    const cpu = REPORT_COLUMNS.pc.signedIn.filter(
      (column) => column.defaultVisible !== false || column.key === 'cpu',
    )
    const keys = fitColumns(cpu, 800).map((column) => column.key)
    expect(keys).toContain('cpu')
    expect(keys).not.toContain('user')
  })

  it('never leaves out the game, the rating and the date', () => {
    expect(keysThatFit(100)).toEqual(['game', 'rating', 'date'])
  })

  it.each(['handheld', 'pc'] as const)('has room for the most columns of a %s list', (type) => {
    const widest = REPORT_COLUMNS[type].signedIn
      .toSorted((a, b) => b.minWidth - a.minWidth)
      .slice(0, MAX_COLUMNS)
    expect(fitColumns(widest, 872)).toHaveLength(MAX_COLUMNS)
  })
})
