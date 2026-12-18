import { AppError } from '@/lib/errors'

export function assertCanVoteOnReports(voter: { isBanned: boolean }): void {
  if (voter.isBanned) AppError.shadowBanned()
}

export interface VoteState {
  value: boolean
  nullifiedAt: Date | null
}

export function assertVoteNotNullified(vote: VoteState | null): void {
  if (vote?.nullifiedAt) AppError.forbidden('A moderator removed this vote.')
}
