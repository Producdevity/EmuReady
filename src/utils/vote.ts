export interface VoteState {
  vote: boolean | null
  upVotes: number
  totalVotes: number
}

/** Choosing the current vote again removes it. */
export function toggleVote(state: VoteState, value: boolean): VoteState {
  const vote = state.vote === value ? null : value
  return {
    vote,
    upVotes: state.upVotes - Number(state.vote === true) + Number(vote === true),
    totalVotes: state.totalVotes - Number(state.vote !== null) + Number(vote !== null),
  }
}

export function getBarWidth(rate: number, voteCount: number): number {
  return rate === 0 && voteCount > 0 ? 100 : rate
}
