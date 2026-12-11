import { describe, expect, it } from 'vitest'
import { toggleScoreVote, toggleVote } from './vote'

describe('toggleVote', () => {
  it.each([
    { from: null, value: true, vote: true, upVotes: 3, totalVotes: 6 },
    { from: null, value: false, vote: false, upVotes: 2, totalVotes: 6 },
    { from: true, value: true, vote: null, upVotes: 1, totalVotes: 4 },
    { from: false, value: false, vote: null, upVotes: 2, totalVotes: 4 },
    { from: true, value: false, vote: false, upVotes: 1, totalVotes: 5 },
    { from: false, value: true, vote: true, upVotes: 3, totalVotes: 5 },
  ])('turns $from into $vote when $value is chosen', (change) => {
    expect(toggleVote({ vote: change.from, upVotes: 2, totalVotes: 5 }, change.value)).toEqual({
      vote: change.vote,
      upVotes: change.upVotes,
      totalVotes: change.totalVotes,
    })
  })
})

describe('toggleScoreVote', () => {
  it.each([
    { from: null, value: true, vote: true, score: 4 },
    { from: null, value: false, vote: false, score: 2 },
    { from: true, value: true, vote: null, score: 2 },
    { from: false, value: false, vote: null, score: 4 },
    { from: true, value: false, vote: false, score: 1 },
    { from: false, value: true, vote: true, score: 5 },
  ])('turns $from into $vote when $value is chosen', (change) => {
    expect(toggleScoreVote({ vote: change.from, score: 3 }, change.value)).toEqual({
      vote: change.vote,
      score: change.score,
    })
  })
})
