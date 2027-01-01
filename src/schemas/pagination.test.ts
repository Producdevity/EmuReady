import { expect, it } from 'vitest'
import { LOOKUP_PAGINATION, PAGINATION } from '@/data/constants'
import { LookupPaginationInputSchema, PaginationInputSchema } from './pagination'

it.each([
  { name: 'list', schema: PaginationInputSchema, max: PAGINATION.MAX_LIMIT },
  { name: 'lookup', schema: LookupPaginationInputSchema, max: LOOKUP_PAGINATION.MAX_LIMIT },
])('limits the size of a $name page', ({ schema, max }) => {
  expect(schema.safeParse({ limit: max }).success).toBe(true)
  expect(schema.safeParse({ limit: max + 1 }).success).toBe(false)
})
