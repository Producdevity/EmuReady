export type VoteAction = 'created' | 'updated' | 'deleted'

// One rule for report and comment votes: only a new vote notifies the author. A direction change
// or a removal notifies nobody; the grouped notification already carries the counts. A vote after
// a removal is new here, so the producers also dedupe per voter and subject.
export function voteNotifies(action: VoteAction): boolean {
  return action === 'created'
}
