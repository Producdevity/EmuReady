import {
  BLOCKED_CONTENT_ERROR_CODE,
  type BlockedContentErrorData,
} from '@/features/user-blocks/shared/constants'
import { getAppErrorData } from '@/lib/trpc-client-errors'

export function getBlockedContent(error: unknown): BlockedContentErrorData | null {
  const payload = getAppErrorData(error)
  if (payload?.code !== BLOCKED_CONTENT_ERROR_CODE) return null
  if (payload.blockedByViewer === true && typeof payload.userId === 'string') {
    return { code: BLOCKED_CONTENT_ERROR_CODE, blockedByViewer: true, userId: payload.userId }
  }
  return { code: BLOCKED_CONTENT_ERROR_CODE, blockedByViewer: false }
}
