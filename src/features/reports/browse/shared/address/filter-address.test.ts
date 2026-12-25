import { describe, expect, it } from 'vitest'
import { RATING_COUNT } from '@/data/ratings'
import {
  type ReportFilters,
  ReportFiltersSchema,
} from '@/features/reports/browse/shared/report-filters.schemas'
import { MAX_SETTING_KEY_LENGTH } from '@/features/reports/browse/shared/setting-key'
import { addressQuery } from '@/features/reports/shared/address-params'
import { INTEGRATED_GRAPHICS_ID } from '@/features/reports/shared/pc-graphics'
import { PcOs } from '@orm'
import {
  hardwareQuery,
  hasFilterParams,
  readFilters,
  readOldRatingIds,
  withOtherType,
  writeFilters,
} from './filter-address'

const a = '00000000-0000-4000-a000-00000000000a'
const b = '00000000-0000-4000-a000-00000000000b'

function read(query: string, type: ReportFilters['type'] = 'handheld') {
  return readFilters(new URLSearchParams(query), type)
}

function write(filters: ReportFilters, query = '') {
  const params = new URLSearchParams(query)
  writeFilters(params, filters)
  return addressQuery(params)
}

const everyFilter: { filters: ReportFilters; query: string }[] = [
  {
    filters: ReportFiltersSchema.parse({
      type: 'handheld',
      search: 'mario & luigi',
      deviceIds: [a, b],
      socIds: [a],
      sameChip: true,
      systemIds: [b],
      emulatorIds: [a],
      settings: [
        { fieldId: a, values: ['turnip 25.3', 'a, b: 100%'] },
        { fieldId: b, values: ['on'] },
      ],
      ratings: [2, 3],
      onlyMine: true,
    }),
    query:
      `search=mario+%26+luigi&deviceIds=${a},${b}&socIds=${a}&sameChip=true&systemIds=${b}` +
      `&emulatorIds=${a}&settings=${a}:turnip+25.3,a%252C+b:+100%2525` +
      `&settings=${b}:on&minRating=3&maxRating=2&myListings=true`,
  },
  {
    filters: ReportFiltersSchema.parse({
      type: 'pc',
      gpuIds: [INTEGRATED_GRAPHICS_ID, a],
      cpuIds: [b],
      minMemory: 16,
      maxMemory: 32,
      os: [PcOs.LINUX, PcOs.WINDOWS],
    }),
    query: `gpuIds=${INTEGRATED_GRAPHICS_ID},${a}&cpuIds=${b}&minMemory=16&maxMemory=32&os=LINUX,WINDOWS`,
  },
]

describe('filters in the address', () => {
  it.each(everyFilter)('writes and reads every $filters.type filter', ({ filters, query }) => {
    expect(write(filters)).toBe(query)
    expect(read(query, filters.type)).toEqual(filters)
  })

  it('leaves defaults out and keeps what is not a filter', () => {
    const query = `sort=rating&systemId=${a}&performanceIds=[1]&deviceIds=${a}`
    expect(write(ReportFiltersSchema.parse({ type: 'handheld' }), query)).toBe('sort=rating')
  })

  it('writes ratings with a gap one by one', () => {
    const filters = ReportFiltersSchema.parse({ type: 'handheld', ratings: [1, 4] })
    expect(write(filters)).toBe('ratings=1,4')
    expect(read('ratings=1,4')).toEqual(filters)
  })

  it('reads the lists of older addresses', () => {
    const list = encodeURIComponent(JSON.stringify([a, b]))
    const expected = expect.objectContaining({ deviceIds: [a, b] })

    expect(read(`deviceIds=${list}`)).toEqual(expected)
    expect(read(`deviceIds=${encodeURIComponent(list)}`)).toEqual(expected)
    expect(read(`deviceIds=${a}&deviceIds=${b}`)).toEqual(expected)
    expect(read(`systemId=${a}`).systemIds).toEqual([a])
    expect(readOldRatingIds(new URLSearchParams('performanceIds=[3,1]'))).toEqual([3, 1])
    expect(readOldRatingIds(new URLSearchParams('performanceIds=[3]&minRating=1'))).toEqual([])
  })

  it.each([
    'deviceIds=undefined&systemIds=[&emulatorIds=,&minRating=9',
    'minRating=2&maxRating=3&ratings=0',
    'minRating=-1&settings=nothing&search=%20&sameChip=true',
    'minRating=2.5&settings=x:y&myListings=1&deviceIds=%E0%A4%A',
  ])('ignores values that mean nothing: %s', (query) => {
    expect(read(query)).toEqual(ReportFiltersSchema.parse({ type: 'handheld' }))
  })

  it('ignores memory that is no amount', () => {
    expect(read('minMemory=0&maxMemory=99999999999&os=BEOS', 'pc')).toEqual(
      ReportFiltersSchema.parse({ type: 'pc' }),
    )
  })

  it('leaves out a setting value that no report can have', () => {
    const tooLong = 'x'.repeat(MAX_SETTING_KEY_LENGTH + 1)
    expect(read(`emulatorIds=${a}&settings=${a}:${tooLong},on`).settings).toEqual([
      { fieldId: a, values: ['on'] },
    ])
  })

  it('keeps settings only with exactly one emulator', () => {
    expect(read(`emulatorIds=${a},${b}&settings=${a}:on`).settings).toEqual([])
    expect(read(`emulatorIds=${a}&settings=${a}:on`).settings).toHaveLength(1)
  })

  it('knows whether an address says anything about filters', () => {
    expect(hasFilterParams(new URLSearchParams('page=2&sort=title'))).toBe(false)
    expect(hasFilterParams(new URLSearchParams(`minRating=${RATING_COUNT}`))).toBe(true)
  })

  it('keeps the shared filters on the other type and brings back its hardware', () => {
    const handheld = read(
      `search=zelda&minRating=3&emulatorIds=${a}&settings=${a}:on&deviceIds=${b}`,
    )
    const pc = withOtherType(handheld, `gpuIds=${a}&minMemory=8&search=old`)

    expect(pc).toEqual(
      read(
        `search=zelda&minRating=3&emulatorIds=${a}&settings=${a}:on&gpuIds=${a}&minMemory=8`,
        'pc',
      ),
    )
    expect(hardwareQuery(handheld)).toBe(`deviceIds=${b}`)
    expect(withOtherType(pc, hardwareQuery(handheld))).toEqual(handheld)
  })
})
