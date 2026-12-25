import { expect, it } from 'vitest'
import { summarizeRatings } from './summarize-ratings'

const january = new Date('2026-01-11T10:00:00Z')
const march = new Date('2026-03-02T10:00:00Z')

function summarize(perfect: number, great: number) {
  return summarizeRatings([
    { rank: 1, label: 'Perfect', count: perfect, newestAt: perfect ? january : null },
    { rank: 2, label: 'Great', count: great, newestAt: great ? march : null },
  ])
}

it('names the rating of most reports, the worse one of two with the same count', () => {
  expect(summarize(3, 2)).toMatchObject({ verdict: { label: 'Perfect', count: 3 }, total: 5 })
  expect(summarize(2, 2)).toMatchObject({ verdict: { label: 'Great', count: 2 }, total: 4 })
})

it('finds the newest report among all ratings', () => {
  expect(summarize(3, 2).newestAt).toEqual(march)
  expect(summarize(3, 0).newestAt).toEqual(january)
})

it('has no answer without reports', () => {
  expect(summarize(0, 0)).toEqual({ total: 0, verdict: null, newestAt: null })
})
