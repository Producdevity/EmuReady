import { describe, expect, it } from 'vitest'
import { PcOs } from '@orm'
import {
  applyFilterChange,
  countActiveFilters,
  hasHardware,
  hidesGamesWithoutReports,
  onHardware,
  possibleFilterChanges,
  withOptions,
  withoutOptions,
  withSetting,
} from './filter-edits'
import { ReportFiltersSchema } from './report-filters.schemas'

const id = '00000000-0000-4000-a000-000000000001'

const handheld = ReportFiltersSchema.parse({
  type: 'handheld',
  deviceIds: [id],
  sameChip: true,
  emulatorIds: [id],
  settings: [{ fieldId: id, values: ['on'] }],
  ratings: [1, 2],
})

describe('onHardware', () => {
  it('replaces every hardware choice and keeps the other filters', () => {
    expect(onHardware(handheld)).toEqual({ ...handheld, deviceIds: [], sameChip: false })
    expect(hasHardware(handheld)).toBe(true)
    expect(hasHardware(onHardware(handheld))).toBe(false)

    const pc = ReportFiltersSchema.parse({ type: 'pc', cpuIds: [id], ratings: [1, 2] })
    expect(onHardware(pc, [id])).toEqual({ ...pc, gpuIds: [id], cpuIds: [] })
  })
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
      'ratings',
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

describe('withOptions', () => {
  const otherId = '00000000-0000-4000-a000-000000000002'

  it('removes the settings when the emulator changes', () => {
    expect(withOptions(handheld, 'emulatorIds', [otherId])).toMatchObject({
      emulatorIds: [otherId],
      settings: [],
    })
  })

  it('includes the same chip only as long as a device is chosen', () => {
    expect(withOptions(handheld, 'deviceIds', [id, otherId])).toMatchObject({ sameChip: true })
    expect(withOptions(handheld, 'deviceIds', [])).toMatchObject({ sameChip: false })
  })

  it('leaves out what is no operating system', () => {
    const pc = ReportFiltersSchema.parse({ type: 'pc' })
    expect(withOptions(pc, 'os', [PcOs.LINUX, 'AMIGA'])).toMatchObject({ os: [PcOs.LINUX] })
  })
})

describe('withSetting', () => {
  it('keeps the place of a setting and removes it with its last value', () => {
    const otherId = '00000000-0000-4000-a000-000000000002'
    const two = withSetting(handheld, otherId, ['fast'])
    expect(withSetting(two, id, ['on', 'off']).settings).toEqual([
      { fieldId: id, values: ['on', 'off'] },
      { fieldId: otherId, values: ['fast'] },
    ])
    expect(withSetting(two, id, []).settings).toEqual([{ fieldId: otherId, values: ['fast'] }])
  })
})

it.each([
  { filters: { systemIds: [id], search: 'zelda' }, hides: false },
  { filters: { deviceIds: [id] }, hides: true },
  { filters: { ratings: [1, 2, 3] }, hides: true },
])('knows whether $filters hides games without reports', ({ filters, hides }) => {
  expect(
    hidesGamesWithoutReports(ReportFiltersSchema.parse({ type: 'handheld', ...filters })),
  ).toBe(hides)
})
