import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BLOCKED_CONTENT_ERROR_CODE } from '@/features/user-blocks/shared/constants'
import { getBlockedContent } from './getBlockedContent'

const getAppErrorDataMock = vi.hoisted(() => vi.fn())
vi.mock('@/lib/trpc-client-errors', () => ({ getAppErrorData: getAppErrorDataMock }))

describe('getBlockedContent', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('returns null when the error carries no app error data', () => {
    getAppErrorDataMock.mockReturnValue(null)

    expect(getBlockedContent(new Error('boom'))).toBeNull()
  })

  it('returns null for another app error code', () => {
    getAppErrorDataMock.mockReturnValue({ code: 'SOMETHING_ELSE', blockedByViewer: true })

    expect(getBlockedContent(new Error('boom'))).toBeNull()
  })

  it('returns the blocked user when the viewer blocked the author', () => {
    getAppErrorDataMock.mockReturnValue({
      code: BLOCKED_CONTENT_ERROR_CODE,
      blockedByViewer: true,
      userId: 'author-1',
      extra: 'dropped',
    })

    expect(getBlockedContent(new Error('boom'))).toEqual({
      code: BLOCKED_CONTENT_ERROR_CODE,
      blockedByViewer: true,
      userId: 'author-1',
    })
  })

  it('hides the author when the author blocked the viewer', () => {
    getAppErrorDataMock.mockReturnValue({
      code: BLOCKED_CONTENT_ERROR_CODE,
      blockedByViewer: false,
      userId: 'author-1',
    })

    expect(getBlockedContent(new Error('boom'))).toEqual({
      code: BLOCKED_CONTENT_ERROR_CODE,
      blockedByViewer: false,
    })
  })

  it('does not expose the author when the viewer flag is set but the user ID is missing', () => {
    getAppErrorDataMock.mockReturnValue({
      code: BLOCKED_CONTENT_ERROR_CODE,
      blockedByViewer: true,
    })

    expect(getBlockedContent(new Error('boom'))).toEqual({
      code: BLOCKED_CONTENT_ERROR_CODE,
      blockedByViewer: false,
    })
  })
})
