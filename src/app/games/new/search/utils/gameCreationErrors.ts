import { toast } from 'sonner'
import { APP_ERROR_CODES, type AppErrorCode } from '@/lib/errors'
import { getAppErrorData } from '@/lib/trpc-client-errors'
import getErrorMessage from '@/utils/getErrorMessage'

export type GameCreationErrorResult =
  | { type: 'submissionLimit'; reportsNeeded: number }
  | { type: 'duplicate'; existingGameId: string }
  | { type: 'duplicateNoId' }
  | { type: 'generic' }

interface ErrorCause {
  code?: AppErrorCode
  existingGameId?: string
  reportsNeeded?: number
}

function isAppErrorCode(value: unknown): value is AppErrorCode {
  return typeof value === 'string' && Object.values(APP_ERROR_CODES).some((code) => code === value)
}

function getErrorCause(error: unknown): ErrorCause | undefined {
  const payload = getAppErrorData(error)
  if (!payload) return undefined

  return {
    code: isAppErrorCode(payload.code) ? payload.code : undefined,
    existingGameId: typeof payload.existingGameId === 'string' ? payload.existingGameId : undefined,
    reportsNeeded: typeof payload.reportsNeeded === 'number' ? payload.reportsNeeded : undefined,
  }
}

export function handleGameCreationError(error: unknown): GameCreationErrorResult {
  const errorMessage = getErrorMessage(error, 'Failed to add game')
  const cause = getErrorCause(error)

  switch (cause?.code) {
    case APP_ERROR_CODES.GAME_SUBMISSION_LIMIT_EXCEEDED: {
      toast.error(errorMessage, {
        duration: 10000,
        description: 'Add compatibility reports for existing games to unlock more submissions.',
      })
      return { type: 'submissionLimit', reportsNeeded: cause.reportsNeeded ?? 1 }
    }

    case APP_ERROR_CODES.GAME_ALREADY_EXISTS: {
      if (cause.existingGameId) {
        toast.info('Game already exists.')
        return { type: 'duplicate', existingGameId: cause.existingGameId }
      }
      toast.error(errorMessage)
      return { type: 'duplicateNoId' }
    }
  }

  toast.error(errorMessage)
  return { type: 'generic' }
}
