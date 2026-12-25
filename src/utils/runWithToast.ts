import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import getErrorMessage from './getErrorMessage'

/** Says how an action ended, with the message it returns or why it failed. Resolves to whether it worked. */
export async function runWithToast(
  action: () => Promise<string>,
  failure: string,
): Promise<boolean> {
  try {
    toast.success(await action())
    return true
  } catch (error) {
    logger.error(`${failure}:`, error)
    toast.error(`${failure}: ${getErrorMessage(error)}`)
    return false
  }
}
