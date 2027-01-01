import { expect, it } from 'vitest'
import {
  buildGpuOrderBy,
  buildGpuWhere,
  buildMobileGpuListQuery,
  buildMobilePcListingGpuQuery,
} from './gpu-query.prisma'

const BRAND_ID = '00000000-0000-4000-a000-000000000002'

const contains = (text: string) => ({ contains: text, mode: 'insensitive' })

it.each([
  ['website', buildGpuWhere(' NVIDIA GeForce RTX ', BRAND_ID)],
  [
    'mobile app',
    buildMobileGpuListQuery({
      search: 'NVIDIA GeForce RTX',
      brandId: BRAND_ID,
      offset: 0,
      limit: 20,
    }).where,
  ],
])('finds a GPU on the %s by model, brand, or brand and model together', (_client, where) => {
  expect(where.brandId).toBe(BRAND_ID)
  expect(where.OR).toEqual(
    expect.arrayContaining([
      { modelName: contains('NVIDIA GeForce RTX') },
      { brand: { name: contains('NVIDIA GeForce RTX') } },
      { AND: [{ brand: { name: contains('NVIDIA') } }, { modelName: contains('GeForce RTX') }] },
    ]),
  )
})

it('filters the GPUs of the mobile report filter by search and brand, up to its limit', () => {
  expect(
    buildMobilePcListingGpuQuery({ search: 'Radeon', brandId: BRAND_ID, limit: 100 }),
  ).toMatchObject({
    where: {
      brandId: BRAND_ID,
      OR: [{ modelName: contains('Radeon') }, { brand: { name: contains('Radeon') } }],
    },
    limit: 100,
  })
})

it('sorts by brand and model unless a column is chosen', () => {
  expect(buildGpuOrderBy()).toEqual([{ brand: { name: 'asc' } }, { modelName: 'asc' }])
  expect(buildGpuOrderBy('pcListings', 'desc')).toEqual([{ pcListings: { _count: 'desc' } }])
})
