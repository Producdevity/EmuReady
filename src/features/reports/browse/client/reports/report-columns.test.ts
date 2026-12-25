import { describe, expect, it } from 'vitest'
import { ReportFiltersSchema } from '@/features/reports/browse/shared/report-filters.schemas'
import { fitColumns, getSameColumns, MAX_COLUMNS, REPORT_COLUMNS } from './report-columns'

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

describe('getSameColumns', () => {
  const id = '00000000-0000-4000-a000-000000000001'
  const otherId = '00000000-0000-4000-a000-000000000002'
  const getKeys = (filters: object) => [...getSameColumns(ReportFiltersSchema.parse(filters))]

  it('names the hardware columns that say the same in every row', () => {
    expect(getKeys({ type: 'handheld', deviceIds: [id] })).toEqual(['device', 'soc'])
    expect(getKeys({ type: 'pc', gpuIds: [id] })).toEqual(['gpu'])
  })

  it('keeps the device when reports of other devices are in the list too', () => {
    expect(getKeys({ type: 'handheld' })).toEqual([])
    expect(getKeys({ type: 'handheld', deviceIds: [id, otherId] })).toEqual([])
    expect(getKeys({ type: 'handheld', deviceIds: [id], socIds: [id] })).toEqual([])
    expect(getKeys({ type: 'handheld', deviceIds: [id], sameChip: true })).toEqual([])
  })
})
