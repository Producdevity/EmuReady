export const BLOCKED_CONTENT_ERROR_CODE = 'BLOCKED_CONTENT'

export type BlockedContentErrorData =
  | { code: typeof BLOCKED_CONTENT_ERROR_CODE; blockedByViewer: true; userId: string }
  | { code: typeof BLOCKED_CONTENT_ERROR_CODE; blockedByViewer: false }
