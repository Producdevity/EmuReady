import { expect, it } from 'vitest'
import { GetClientUsageSchema, GetEndpointUsageSchema } from './client-usage.schemas'

it('defaults to 30 days, 100 rows and no search', () => {
  expect(GetEndpointUsageSchema.parse({})).toEqual({ period: 30, limit: 100, search: '' })
})

it.each([{ period: 7 }, { period: '30' }, { limit: 0 }, { limit: 1001 }])('refuses %j', (input) => {
  expect(GetClientUsageSchema.safeParse(input).success).toBe(false)
})
