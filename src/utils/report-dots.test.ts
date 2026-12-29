import { expect, it } from 'vitest'
import { toReportDots } from './report-dots'

it('shows one dot per report with the best rating on the right', () => {
  expect(toReportDots([2, 1, 0, 0, 0, 0, 0, 1], 6, [])).toEqual([null, null, 8, 2, 1, 1])
})

it('keeps the proportions when there are more reports than holes', () => {
  expect(toReportDots([500, 250, 250, 0, 0, 0, 0, 0], 4, [])).toEqual([3, 2, 1, 1])
})

it('leaves an empty hole for a report that is not counted', () => {
  expect(toReportDots([1, 1, 1, 0, 0, 0, 0, 0], 4, [1])).toEqual([null, null, null, 1])
  expect(toReportDots([1, 1, 1, 0, 0, 0, 0, 0], 4, [2, 3])).toEqual([null, 3, 2, null])
})

it('keeps a dot for every rating, however rare', () => {
  const row = toReportDots([300, 0, 0, 0, 0, 0, 2, 1], 20, [])

  expect(row).toEqual([8, 7, ...Array<number>(18).fill(1)])
})

it('takes the dots for rare ratings from the one that has the most above its share', () => {
  const row = toReportDots([60, 60, 1, 1, 1, 1, 1, 1], 16, [])

  expect(row).toEqual([8, 7, 6, 5, 4, 3, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1])
})

it('shows only the dot of a rare rating when the others are not counted', () => {
  expect(toReportDots([0, 1000, 1, 0, 0, 0, 0, 0], 4, [3])).toEqual([3, null, null, null])
})

it('has only empty holes without reports', () => {
  expect(toReportDots([0, 0, 0, 0, 0, 0, 0, 0], 2, [])).toEqual([null, null])
})
