import { type CommentVoteTrustAction } from '@/features/reports/server/vote-trust-effects'
import { type VoteAction } from '@/server/notifications/events/vote-actions'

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
