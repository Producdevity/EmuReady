export interface VoteState {
  vote: boolean | null
  upVotes: number
  totalVotes: number
}

export interface ScoreState {
  vote: boolean | null
  score: number
}

/** Choosing the current vote again removes it. */
function getNextVote(vote: boolean | null, value: boolean): boolean | null {
  return vote === value ? null : value
}

function getVotePoints(vote: boolean | null): number {
  return Number(vote === true) - Number(vote === false)
}

export function toggleVote(state: VoteState, value: boolean): VoteState {
  const vote = getNextVote(state.vote, value)
  return {
    vote,
    upVotes: state.upVotes - Number(state.vote === true) + Number(vote === true),
    totalVotes: state.totalVotes - Number(state.vote !== null) + Number(vote !== null),
  }
}

export function toggleScoreVote(state: ScoreState, value: boolean): ScoreState {
  const vote = getNextVote(state.vote, value)
  return { vote, score: state.score - getVotePoints(state.vote) + getVotePoints(vote) }
}

export function getBarWidth(rate: number, voteCount: number): number {
  return rate === 0 && voteCount > 0 ? 100 : rate
}
