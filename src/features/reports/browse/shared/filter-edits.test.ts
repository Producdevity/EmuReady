import { describe, expect, it } from 'vitest'
import {
  applyFilterChange,
  countActiveFilters,
  possibleFilterChanges,
  withoutOptions,
} from './filter-edits'
import { ReportFiltersSchema } from './report-filters.schemas'

const id = '00000000-0000-4000-a000-000000000001'

const handheld = ReportFiltersSchema.parse({
  type: 'handheld',
  deviceIds: [id],
  sameChip: true,
  emulatorIds: [id],
  settings: [{ fieldId: id, values: ['on'] }],
  minRating: 2,
})

describe('withoutOptions', () => {
  it('treats devices, chips and the same chip as one filter', () => {
    expect(withoutOptions(handheld, 'socIds')).toEqual({
      ...handheld,
      deviceIds: [],
      sameChip: false,
    })
  })

  it('removes the settings with their emulator', () => {
    expect(withoutOptions(handheld, 'emulatorIds')).toEqual({
      ...handheld,
      emulatorIds: [],
      settings: [],
    })
  })
})

describe('possibleFilterChanges', () => {
  it('names the filters that are set', () => {
    expect(possibleFilterChanges(handheld)).toEqual([
      'deviceIds',
      'emulatorIds',
      'settings',
      'minRating',
    ])
  })

  it('offers the same chip only for devices that do not include it yet', () => {
    const oneDevice = ReportFiltersSchema.parse({ type: 'handheld', deviceIds: [id] })
    expect(possibleFilterChanges(oneDevice)).toContain('sameChip')
    expect(possibleFilterChanges(applyFilterChange(oneDevice, 'sameChip'))).not.toContain(
      'sameChip',
    )
    expect(possibleFilterChanges(applyFilterChange(oneDevice, 'deviceIds'))).toEqual([])
  })

  it('has nothing left to offer once every change is made', () => {
    const cleared = possibleFilterChanges(handheld).reduce(applyFilterChange, handheld)
    expect(possibleFilterChanges(cleared)).toEqual([])
  })
})

describe('countActiveFilters', () => {
  it('counts a filter once, whatever number of values it has', () => {
    expect(countActiveFilters(handheld)).toBe(5)
    expect(countActiveFilters(ReportFiltersSchema.parse({ type: 'pc' }))).toBe(0)
    expect(
      countActiveFilters(ReportFiltersSchema.parse({ type: 'pc', minMemory: 8, maxMemory: 16 })),
    ).toBe(1)
  })
})
