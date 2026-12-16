import { afterEach, describe, expect, it, vi } from 'vitest'
import { logger } from './logger'

const scope = vi.hoisted(() => ({ setContext: vi.fn(), setLevel: vi.fn() }))
const sentry = vi.hoisted(() => ({
  captureException: vi.fn(),
  withScope: vi.fn((callback: (current: typeof scope) => void) => callback(scope)),
  logger: { error: vi.fn(), fatal: vi.fn(), warn: vi.fn(), info: vi.fn() },
}))

vi.mock('@sentry/nextjs', () => sentry)

afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('logger.error', () => {
  it('captures an Error as an exception', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const error = new Error('boom')

    logger.error('Request failed', error)

    expect(sentry.captureException).toHaveBeenCalledWith(error, {
      tags: { errorMessage: 'Request failed' },
    })
    expect(sentry.logger.error).not.toHaveBeenCalled()
  })

  it.each([
    ['a string', 'boom', 'boom'],
    ['a plain object', { code: 'P2002' }, '{"code":"P2002"}'],
    ['no error', undefined, undefined],
  ])('describes %s in the Sentry log', (_label, error, expected) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)

    logger.error('Request failed', error)

    expect(sentry.logger.error).toHaveBeenCalledWith('Request failed', { error: expected })
  })

  it('describes an object that cannot be serialized', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const circular: Record<string, unknown> = {}
    circular.self = circular

    logger.error('Request failed', circular)

    expect(sentry.logger.error).toHaveBeenCalledWith('Request failed', {
      error: 'Unserializable error',
    })
  })
})
