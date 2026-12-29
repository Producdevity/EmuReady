import { TRPCClientError } from '@trpc/client'
import { expect, it } from 'vitest'
import { APP_ERROR_CODES } from '@/lib/errors'
import { getGameRefusal } from './game-refusal'

function clientError(appError: unknown): unknown {
  return TRPCClientError.from({
    error: { code: -32600, message: 'game error', data: { appError } },
  })
}

it.each([
  [
    'a game that is already here',
    { code: APP_ERROR_CODES.GAME_ALREADY_EXISTS, existingGameId: 'game-1' },
    { type: 'known', gameId: 'game-1' },
  ],
  [
    'a game that is already here, without its id',
    { code: APP_ERROR_CODES.GAME_ALREADY_EXISTS },
    null,
  ],
  [
    'the limit for new games',
    { code: APP_ERROR_CODES.GAME_SUBMISSION_LIMIT_EXCEEDED, reportsNeeded: 3 },
    { type: 'limit', reportsNeeded: 3 },
  ],
  [
    'the limit for new games, without a number',
    { code: APP_ERROR_CODES.GAME_SUBMISSION_LIMIT_EXCEEDED },
    { type: 'limit', reportsNeeded: 1 },
  ],
  ['another code', { code: 'SOMETHING_ELSE' }, null],
])('reads %s', (_name, appError, refusal) => {
  expect(getGameRefusal(clientError(appError))).toEqual(refusal)
})

it('leaves errors without a code alone', () => {
  expect(getGameRefusal(new Error('No connection'))).toBeNull()
})
