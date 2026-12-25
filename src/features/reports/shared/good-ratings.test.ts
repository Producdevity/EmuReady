import { describe, expect, it } from 'vitest'
import { findBest, runsPoorly, runsWell } from './good-ratings'

describe('findBest', () => {
  it('leaves out what has fewer than five reports', () => {
    expect(findBest([{ good: 4, total: 4 }])).toBeNull()
    expect(
      findBest([
        { good: 4, total: 4 },
        { good: 3, total: 6 },
      ]),
    ).toEqual({ good: 3, total: 6 })
  })

  it('prefers a high share, and between high shares the one more reports confirm', () => {
    const wellTested = { good: 25, total: 29 }
    expect(findBest([{ good: 5, total: 5 }, wellTested, { good: 30, total: 100 }])).toBe(wellTested)
  })

  it('names nothing when no report says Great or better', () => {
    expect(findBest([{ good: 0, total: 40 }])).toBeNull()
  })
})

it('judges a share only from five reports on', () => {
  expect(runsWell({ good: 4, total: 4 })).toBe(false)
  expect(runsWell({ good: 7, total: 10 })).toBe(true)
  expect(runsPoorly({ good: 0, total: 4 })).toBe(false)
  expect(runsPoorly({ good: 2, total: 5 })).toBe(false)
  expect(runsPoorly({ good: 1, total: 5 })).toBe(true)
})
