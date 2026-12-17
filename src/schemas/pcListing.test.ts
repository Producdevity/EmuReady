import { describe, expect, it } from 'vitest'
import { GetProcessedSchema, GetPendingListingsSchema } from './listing'
import { GetPendingPcListingsSchema, GetProcessedPcSchema } from './pcListing'

const invalidPagination = [{ page: 0 }, { page: -1 }, { limit: 0 }, { limit: -5 }]

describe('admin review pagination', () => {
  const schemas = [
    ['pending PC reports', GetPendingPcListingsSchema],
    ['processed PC reports', GetProcessedPcSchema],
    ['pending Handheld reports', GetPendingListingsSchema],
    ['processed Handheld reports', GetProcessedSchema],
  ] as const

  describe.each(schemas)('%s', (_name, schema) => {
    it.each(invalidPagination)('rejects %o', (input) => {
      expect(schema.safeParse(input).success).toBe(false)
    })

    it('accepts the first page', () => {
      expect(schema.safeParse({ page: 1, limit: 10 }).success).toBe(true)
    })
  })
})
