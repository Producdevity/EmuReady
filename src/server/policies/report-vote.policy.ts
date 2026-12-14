import { AppError } from '@/lib/errors'

/** Applies to Handheld and PC Reports and to their comments, on every transport. */
export function assertCanVoteOnReports(voter: { isBanned: boolean }): void {
  if (voter.isBanned) AppError.shadowBanned()
}
