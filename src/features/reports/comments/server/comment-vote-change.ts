import { type VoteAction } from '@/server/notifications/events/vote-actions'
import { type CommentVoteTrustAction } from '@/server/utils/vote-trust-effects'

interface CommentVoteChange {
  action: VoteAction
  trustAction: CommentVoteTrustAction
  value: boolean
  scoreChange: number
}

/** Repeating the current vote, or requesting `null`, removes it. Returns `null` when nothing changes. */
export function commentVoteChange(
  previous: boolean | null,
  requested: boolean | null,
): CommentVoteChange | null {
  if (previous === null) {
    if (requested === null) return null
    return {
      action: 'created',
      trustAction: requested ? 'upvote' : 'downvote',
      value: requested,
      scoreChange: requested ? 1 : -1,
    }
  }
  if (requested === null || requested === previous) {
    return {
      action: 'deleted',
      trustAction: 'remove',
      value: previous,
      scoreChange: previous ? -1 : 1,
    }
  }
  return {
    action: 'updated',
    trustAction: 'change',
    value: requested,
    scoreChange: requested ? 2 : -2,
  }
}
