import { expect, it } from 'vitest'
import {
  buildCpuOrderBy,
  buildCpuWhere,
  buildMobileCpuListQuery,
  buildMobilePcListingCpuQuery,
} from './cpu-query.prisma'

const BRAND_ID = '00000000-0000-4000-a000-000000000002'

const contains = (text: string) => ({ contains: text, mode: 'insensitive' })

it.each([
  ['website', buildCpuWhere(' Intel Core i7 ', BRAND_ID)],
  [
    'mobile app',
    buildMobileCpuListQuery({ search: 'Intel Core i7', brandId: BRAND_ID, offset: 0, limit: 20 })
      .where,
  ],
])('finds a CPU on the %s by model, brand, or brand and model together', (_client, where) => {
  expect(where.brandId).toBe(BRAND_ID)
  expect(where.OR).toEqual(
    expect.arrayContaining([
      { modelName: contains('Intel Core i7') },
      { brand: { name: contains('Intel Core i7') } },
      { AND: [{ brand: { name: contains('Intel') } }, { modelName: contains('Core i7') }] },
    ]),
  )
})

it('filters the CPUs of the mobile report filter by search and brand, up to its limit', () => {
  expect(
    buildMobilePcListingCpuQuery({ search: 'Ryzen', brandId: BRAND_ID, limit: 100 }),
  ).toMatchObject({
    where: {
      brandId: BRAND_ID,
      OR: [{ modelName: contains('Ryzen') }, { brand: { name: contains('Ryzen') } }],
    },
    limit: 100,
  })
})

it('sorts by brand and model unless a column is chosen', () => {
  expect(buildCpuOrderBy()).toEqual([{ brand: { name: 'asc' } }, { modelName: 'asc' }])
  expect(buildCpuOrderBy('pcListings', 'desc')).toEqual([{ pcListings: { _count: 'desc' } }])
})
