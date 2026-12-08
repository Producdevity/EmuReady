export type VoteAction = 'created' | 'updated' | 'deleted'

// One rule for report and comment votes: only a new vote notifies the author. A direction change
// or a removal notifies nobody; the grouped notification already carries the counts.
export function voteNotifies(action: VoteAction): boolean {
  return action === 'created'
}
