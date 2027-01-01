import { expect, it } from 'vitest'
import { calculateWilsonScore } from '@/utils/wilson-score'

it.each([
  { up: 0, down: 0, score: 0.5 },
  { up: 1, down: 0, score: 0.95 },
  { up: 100, down: 0, score: 0.995 },
  { up: 0, down: 1, score: 0.05 },
  { up: 0, down: 100, score: 0.005 },
  { up: 1, down: 1, score: 0.337 },
  { up: 50, down: 50, score: 0.483 },
  { up: 3, down: 1, score: 0.645 },
  { up: 75, down: 25, score: 0.735 },
  { up: 1, down: 3, score: 0.177 },
])('scores $up up and $down down as $score', ({ up, down, score }) => {
  expect(calculateWilsonScore(up, down)).toBeCloseTo(score, 2)
})

it('ranks more agreement and more votes higher', () => {
  const bestToWorst = [
    [10, 0],
    [2, 0],
    [1, 0],
    [15, 5],
    [0, 0],
    [5, 5],
    [0, 1],
    [0, 10],
  ]
  const scores = bestToWorst.map(([up, down]) => calculateWilsonScore(up, down))

  expect(scores).toEqual(scores.toSorted((a, b) => b - a))
  expect(new Set(scores).size).toBe(scores.length)
})
