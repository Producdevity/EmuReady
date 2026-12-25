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

it('shows a dot for a counted rating that is too rare for one', () => {
  expect(toReportDots([0, 1000, 1, 0, 0, 0, 0, 0], 4, [3])).toEqual([3, null, null, null])
})

it('has only empty holes without reports', () => {
  expect(toReportDots([0, 0, 0, 0, 0, 0, 0, 0], 2, [])).toEqual([null, null])
})
