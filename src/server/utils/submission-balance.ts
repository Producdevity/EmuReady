import { GAME_SUBMISSION_LIMITS } from '@/data/constants'

interface SubmissionCounts {
  gamesCount: number
  listingsCount: number
  pcListingsCount: number
}

export function submissionBalance(counts: SubmissionCounts) {
  const totalListingsCount = counts.listingsCount + counts.pcListingsCount
  const buffer = GAME_SUBMISSION_LIMITS.BUFFER
  const difference = counts.gamesCount - totalListingsCount

  const canSubmitGame = difference < buffer
  const reportsNeeded = canSubmitGame ? 0 : difference - buffer + 1

  return {
    ...counts,
    totalListingsCount,
    buffer,
    canSubmitGame,
    reportsNeeded,
  }
}
