import { getAppErrorData } from '@/lib/trpc-client-errors'
import { BLOCKED_CONTENT_ERROR_CODE, type BlockedContentErrorData } from '../../shared/constants'

export function getBlockedContent(error: unknown): BlockedContentErrorData | null {
  const payload = getAppErrorData(error)
  if (payload?.code !== BLOCKED_CONTENT_ERROR_CODE) return null
  if (payload.blockedByViewer === true && typeof payload.userId === 'string') {
    return { code: BLOCKED_CONTENT_ERROR_CODE, blockedByViewer: true, userId: payload.userId }
  }
  return { code: BLOCKED_CONTENT_ERROR_CODE, blockedByViewer: false }
}
