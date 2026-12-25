import { expect, it } from 'vitest'
import { findVerdict } from './find-verdict'

const SCALES = [
  { id: 1, rank: 1, label: 'Perfect' },
  { id: 2, rank: 2, label: 'Great' },
  { id: 8, rank: 8, label: 'Nothing' },
]

it('finds the rating with the most reports over all tallies', () => {
  const tallies = [
    { performanceId: 1, count: 2 },
    { performanceId: 8, count: 3 },
    { performanceId: 1, count: 2 },
  ]
  expect(findVerdict(tallies, SCALES)).toEqual({ rank: 1, label: 'Perfect', count: 4 })
})

it('has none without reports', () => {
  expect(findVerdict([], SCALES)).toBeNull()
})
