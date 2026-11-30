export const BLOCKED_CONTENT_ERROR_CODE = 'BLOCKED_CONTENT'

/** Error cause for a Compatibility Report hidden by a block between the viewer and its author. */
export type BlockedContentErrorData =
  | { code: typeof BLOCKED_CONTENT_ERROR_CODE; blockedByViewer: true; userId: string }
  | { code: typeof BLOCKED_CONTENT_ERROR_CODE; blockedByViewer: false }
