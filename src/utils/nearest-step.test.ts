import { expect, it } from 'vitest'
import { toNearestStep } from './nearest-step'

it.each([
  { value: 0.8, min: 0, max: 0.9, step: 1, expected: 0 },
  { value: 1.4, min: 0.5, max: 4.5, step: 1, expected: 1.5 },
  { value: 0.57, min: 0, max: 1.15, step: 0.01, expected: 0.57 },
  { value: 1.15, min: 0, max: 1.15, step: 0.01, expected: 1.15 },
  { value: -3, min: 0, max: 10, step: 1, expected: 0 },
  { value: 30, min: 0, max: 10, step: 1, expected: 10 },
  { value: 7, min: 7, max: 7, step: 1, expected: 7 },
])('moves $value between $min and $max to $expected', ({ value, expected, ...steps }) => {
  expect(toNearestStep(value, steps)).toBe(expected)
})
