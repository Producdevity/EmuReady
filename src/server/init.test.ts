import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  notification: vi.fn(),
  switchGame: vi.fn<() => Promise<void>>(),
  threeDsGame: vi.fn<() => Promise<void>>(),
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

vi.mock('@/lib/logger', () => ({ logger: mocks.logger }))
vi.mock('@/features/notifications/server/worker/notification.worker', () => ({
  startNotificationWorker: mocks.notification,
}))
vi.mock('@/server/db', () => ({ prisma: {} }))
vi.mock('./utils/switchGameInit', () => ({ initializeSwitchGameService: mocks.switchGame }))
vi.mock('./utils/threeDsGameInit', () => ({ initializeThreeDsGameService: mocks.threeDsGame }))

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  globalThis.serverInitialization = undefined
  globalThis.serverServiceStatus = undefined
  mocks.notification.mockReturnValue(true)
})

afterEach(() => {
  globalThis.serverInitialization = undefined
  globalThis.serverServiceStatus = undefined
})

describe('server startup', () => {
  it('starts the notification worker once without waiting for stalled catalog downloads', async () => {
    mocks.switchGame.mockReturnValue(new Promise<void>(() => {}))
    mocks.threeDsGame.mockReturnValue(new Promise<void>(() => {}))
    const server = await import('./init')

    await server.initializeServerOnce()
    await server.initializeServerOnce()

    expect(mocks.notification).toHaveBeenCalledTimes(1)
    expect(mocks.switchGame).toHaveBeenCalledTimes(1)
    expect(mocks.threeDsGame).toHaveBeenCalledTimes(1)
    expect(mocks.logger.info).toHaveBeenCalledWith('[init] Notification worker started')
    expect(mocks.logger.info).not.toHaveBeenCalledWith('[init] All server services initialized')
  })

  it('reports the notification worker as off when it did not start', async () => {
    mocks.notification.mockReturnValue(false)
    mocks.switchGame.mockResolvedValue()
    mocks.threeDsGame.mockResolvedValue()
    const server = await import('./init')

    await server.initializeServerOnce()

    expect(mocks.logger.info).toHaveBeenCalledWith(
      '[init] Notification worker is off (NOTIFICATIONS_WORKER=off)',
    )
    expect(mocks.logger.info).not.toHaveBeenCalledWith('[init] Notification worker started')
  })

  it('records an initializer rejection without rejecting server startup', async () => {
    const upstreamError = new Error('Catalog unavailable')
    mocks.switchGame.mockRejectedValue(upstreamError)
    mocks.threeDsGame.mockResolvedValue()
    const server = await import('./init')

    await server.initializeServerOnce()

    await vi.waitFor(() => {
      expect(mocks.logger.warn).toHaveBeenCalledWith(
        '[init] Some services failed to initialize. They will be retried on next access.',
      )
    })
    expect(mocks.notification).toHaveBeenCalledTimes(1)
    expect(mocks.logger.error).toHaveBeenCalledWith(expect.any(String), upstreamError)
    expect(mocks.logger.info).toHaveBeenCalledWith('[init] 3DS game service initialized')
    expect(mocks.logger.info).not.toHaveBeenCalledWith('[init] Switch game service initialized')
  })
})
