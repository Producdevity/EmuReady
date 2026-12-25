import { expect, it } from 'vitest'
import { ApiUsagePeriod } from '@orm'
import { getLastWeeks, getThisMonth } from './usage-windows'

// A Thursday.
const NOW = new Date('2026-12-24T12:00:00Z')

function windows(period: ApiUsagePeriod, counts: Record<string, number>) {
  return Object.entries(counts).map(([windowStart, requestCount]) => ({
    id: windowStart,
    period,
    windowStart: new Date(windowStart),
    requestCount,
    firstRequestAt: null,
    lastRequestAt: null,
  }))
}

it('fills weeks without requests and puts this week last', () => {
  const weeks = getLastWeeks(
    windows(ApiUsagePeriod.WEEK, {
      '2026-12-21T00:00:00Z': 40,
      // The Monday of a server in Amsterdam.
      '2026-12-06T23:00:00Z': 12,
      '2026-10-05T00:00:00Z': 99,
    }),
    3,
    NOW,
  )
  expect(weeks).toEqual([
    { start: new Date('2026-12-07'), count: 12 },
    { start: new Date('2026-12-14'), count: 0 },
    { start: new Date('2026-12-21'), count: 40 },
  ])
})

it('counts only the current month', () => {
  const months = windows(ApiUsagePeriod.MONTH, { '2026-11-01T00:00:00Z': 500 })
  expect(getThisMonth(months, NOW)).toBe(0)
  expect(
    getThisMonth(
      [...windows(ApiUsagePeriod.MONTH, { '2026-12-01T00:00:00Z': 70 }), ...months],
      NOW,
    ),
  ).toBe(70)
})
