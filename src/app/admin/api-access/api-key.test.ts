import { expect, it } from 'vitest'
import { formatKeyLimit } from './api-key'

const key = { isSystemKey: false, monthlyQuota: 0, weeklyQuota: 2_000, burstQuota: 0 }

it('shows the normal limit only for a key without any limit of its own', () => {
  expect(formatKeyLimit(key, key.weeklyQuota)).toBe('2,000')
  expect(formatKeyLimit(key, key.monthlyQuota)).toBe('No limit')
  expect(formatKeyLimit({ ...key, weeklyQuota: 0 }, 0)).toBe('Normal limit')
  expect(formatKeyLimit({ ...key, isSystemKey: true }, key.weeklyQuota)).toBe('Normal limit')
})
