import { APP_ERROR_CODES } from '@/lib/errors'
import { getAppErrorData } from '@/lib/trpc-client-errors'

export type GameRefusal =
  { type: 'limit'; reportsNeeded: number } | { type: 'known'; gameId: string }

/** The reasons of the server that the page explains itself. Other errors give null. */
export function getGameRefusal(error: unknown): GameRefusal | null {
  const data = getAppErrorData(error)

  if (data?.code === APP_ERROR_CODES.GAME_SUBMISSION_LIMIT_EXCEEDED) {
    return {
      type: 'limit',
      reportsNeeded: typeof data.reportsNeeded === 'number' ? data.reportsNeeded : 1,
    }
  }

  if (
    data?.code === APP_ERROR_CODES.GAME_ALREADY_EXISTS &&
    typeof data.existingGameId === 'string'
  ) {
    return { type: 'known', gameId: data.existingGameId }
  }

  return null
}
