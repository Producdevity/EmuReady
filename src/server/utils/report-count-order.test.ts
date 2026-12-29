import { expect, it } from 'vitest'
import { inIdOrder } from '@/server/utils/report-ranking'
import { Prisma } from '@orm/client'
import { idsByReportCount } from './report-count-order'

const entries = [
  { id: 'a', count: 2 },
  { id: 'b', count: 5 },
  { id: 'c', count: 2 },
]

it('orders by count and keeps the given order among equal counts', () => {
  expect(idsByReportCount(entries, Prisma.SortOrder.desc)).toEqual(['b', 'a', 'c'])
  expect(idsByReportCount(entries, Prisma.SortOrder.asc)).toEqual(['a', 'c', 'b'])
})

it('puts rows in the order of the ids and skips ids without a row', () => {
  expect(inIdOrder(['b', 'gone', 'a'], [{ id: 'a' }, { id: 'b' }])).toEqual([
    { id: 'b' },
    { id: 'a' },
  ])
})
