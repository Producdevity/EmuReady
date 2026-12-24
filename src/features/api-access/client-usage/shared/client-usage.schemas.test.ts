import { describe, expect, it } from 'vitest'
import { GetClientUsageSchema, GetEndpointUsageSchema } from './client-usage.schemas'

describe('client usage schemas', () => {
  it('defaults to 30 days, 100 rows and no search', () => {
    expect(GetClientUsageSchema.parse({})).toEqual({ period: 30, limit: 100 })
    expect(GetEndpointUsageSchema.parse({})).toEqual({ period: 30, limit: 100, search: '' })
  })

  it.each([30, 90, 365])('accepts %i days', (period) => {
    expect(GetClientUsageSchema.parse({ period }).period).toBe(period)
  })

  it.each([0, 7, 31, 366, '30'])('refuses %j days', (period) => {
    expect(GetClientUsageSchema.safeParse({ period }).success).toBe(false)
  })

  it('refuses a limit outside 1 to 1000', () => {
    expect(GetClientUsageSchema.safeParse({ limit: 0 }).success).toBe(false)
    expect(GetClientUsageSchema.safeParse({ limit: 1001 }).success).toBe(false)
  })

  it('trims the search', () => {
    expect(GetEndpointUsageSchema.parse({ search: '  games ' }).search).toBe('games')
  })
})
