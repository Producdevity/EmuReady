import { describe, expect, it } from 'vitest'
import {
  GetHandheldReportsSchema,
  GetPcReportsSchema,
} from '@/features/reports/list/shared/report-list-query.schemas'
import { GetGamesSchema } from './game'

const catalogs = [
  { name: 'games', schema: GetGamesSchema, defaultLimit: 100, maxLimit: 100 },
  { name: 'handheld reports', schema: GetHandheldReportsSchema, defaultLimit: 10, maxLimit: 100 },
  { name: 'PC reports', schema: GetPcReportsSchema, defaultLimit: 10, maxLimit: 100 },
]

describe.each(catalogs)('$name pagination', (catalog) => {
  it('preserves its existing defaults', () => {
    expect(catalog.schema.parse({})).toMatchObject({ limit: catalog.defaultLimit })
  })

  it.each([0, -1, 1.5, Infinity, NaN, 1e40, Number.MAX_SAFE_INTEGER + 1])(
    'rejects the page or limit %s',
    (value) => {
      expect(catalog.schema.safeParse({ page: value }).success).toBe(false)
      expect(catalog.schema.safeParse({ limit: value }).success).toBe(false)
    },
  )

  it('accepts its maximum and rejects an excessive limit', () => {
    expect(catalog.schema.safeParse({ limit: catalog.maxLimit }).success).toBe(true)
    expect(catalog.schema.safeParse({ limit: catalog.maxLimit + 1 }).success).toBe(false)
  })

  it('accepts the last safe calculated offset and rejects the next page', () => {
    const page = Math.floor(Number.MAX_SAFE_INTEGER / catalog.maxLimit) + 1
    expect(catalog.schema.safeParse({ page, limit: catalog.maxLimit }).success).toBe(true)
    expect(catalog.schema.safeParse({ page: page + 1, limit: catalog.maxLimit }).success).toBe(
      false,
    )
  })
})

it('gives an omitted games input the same defaults as an empty one', () => {
  expect(GetGamesSchema.parse(undefined)).toEqual(GetGamesSchema.parse({}))
  expect(GetGamesSchema.parse({}).page).toBeUndefined()
  expect(GetGamesSchema.parse({}).offset).toBe(0)
})

it.each([-1, 0.5, Infinity, NaN, 1e40, Number.MAX_SAFE_INTEGER + 1])(
  'rejects an invalid game offset %s',
  (offset) => {
    expect(GetGamesSchema.safeParse({ offset }).success).toBe(false)
  },
)
