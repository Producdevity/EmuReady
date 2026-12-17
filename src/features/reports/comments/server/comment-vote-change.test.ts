import { describe, expect, it } from 'vitest'
import { commentVoteChange } from './comment-vote-change'

describe('commentVoteChange', () => {
  it.each([
    { previous: null, requested: true, action: 'created', trustAction: 'upvote', scoreChange: 1 },
    {
      previous: null,
      requested: false,
      action: 'created',
      trustAction: 'downvote',
      scoreChange: -1,
    },
    { previous: true, requested: false, action: 'updated', trustAction: 'change', scoreChange: -2 },
    { previous: false, requested: true, action: 'updated', trustAction: 'change', scoreChange: 2 },
    { previous: true, requested: true, action: 'deleted', trustAction: 'remove', scoreChange: -1 },
    { previous: false, requested: null, action: 'deleted', trustAction: 'remove', scoreChange: 1 },
  ] as const)('from $previous with $requested: $action, score change $scoreChange', (example) => {
    expect(commentVoteChange(example.previous, example.requested)).toMatchObject({
      action: example.action,
      trustAction: example.trustAction,
      scoreChange: example.scoreChange,
    })
  })

  it('keeps the removed value so its effects can be reversed', () => {
    expect(commentVoteChange(false, null)?.value).toBe(false)
  })

  it('changes nothing when removing a vote that does not exist', () => {
    expect(commentVoteChange(null, null)).toBeNull()
  })
})
