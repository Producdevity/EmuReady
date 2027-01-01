import { expect, it } from 'vitest'
import { computeVoteCounts, type VoteForCounting } from './moderator-info'

function vote(value: boolean, nullifiedAt: Date | null = null): VoteForCounting {
  return { value, nullifiedAt }
}

it('counts active votes by direction and removed votes on their own', () => {
  const removed = new Date('2026-01-01')
  expect(
    computeVoteCounts([
      vote(true),
      vote(true, removed),
      vote(false),
      vote(false, removed),
      vote(true),
      vote(true),
      vote(false),
    ]),
  ).toEqual({ up: 3, down: 2, nullified: 2 })
})
