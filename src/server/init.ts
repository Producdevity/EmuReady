/**
 * Server-side initialization that runs once on startup
 * This file should be imported at the top of instrumentation.ts
 *
 * Services are initialized with retry logic to handle transient failures.
 * If a service fails to initialize, it will be retried on next access.
 */

import { startNotificationWorker } from '@/features/notifications/server/worker/notification.worker'
import { logger } from '@/lib/logger'
import { prisma } from '@/server/db'
import { ms } from '@/utils/time'
import { initializeSwitchGameService } from './utils/switchGameInit'
import { initializeThreeDsGameService } from './utils/threeDsGameInit'

interface ServiceStatus {
  initialized: boolean
  lastAttempt: Date | null
  failureCount: number
}

// Use global to persist across hot reloads in development
const globalForServices = globalThis as unknown as {
  serviceStatus: Record<string, ServiceStatus>
  initializationPromise?: Promise<void>
}

const serviceStatus: Record<string, ServiceStatus> = globalForServices.serviceStatus ?? {
  notification: { initialized: false, lastAttempt: null, failureCount: 0 },
  switchGame: { initialized: false, lastAttempt: null, failureCount: 0 },
  threeDsGame: { initialized: false, lastAttempt: null, failureCount: 0 },
}

serviceStatus.notification ??= { initialized: false, lastAttempt: null, failureCount: 0 }
serviceStatus.switchGame ??= { initialized: false, lastAttempt: null, failureCount: 0 }
serviceStatus.threeDsGame ??= { initialized: false, lastAttempt: null, failureCount: 0 }

if (process.env.NODE_ENV !== 'production') globalForServices.serviceStatus = serviceStatus

const MAX_RETRY_ATTEMPTS = 3
const RETRY_DELAY_MS = ms.seconds(5) // 5 seconds between retries

async function startNotificationWorkerWithRetry(): Promise<boolean> {
  const status = serviceStatus.notification

  // Skip if already initialized
  if (status.initialized) return true

  // Skip if we've exceeded max retries recently
  if (status.failureCount >= MAX_RETRY_ATTEMPTS) {
    const timeSinceLastAttempt = status.lastAttempt
      ? Date.now() - status.lastAttempt.getTime()
      : Infinity

    // Only retry after delay if we've failed too many times
    if (timeSinceLastAttempt < RETRY_DELAY_MS) return false

    // Reset failure count after delay for another round of attempts
    status.failureCount = 0
  }

  status.lastAttempt = new Date()

  try {
    startNotificationWorker(prisma)
    status.initialized = true
    status.failureCount = 0
    logger.info('[init] Notification worker started')
    return true
  } catch (error) {
    status.failureCount++
    logger.error(
      `[init] Failed to start notification worker (attempt ${status.failureCount}/${MAX_RETRY_ATTEMPTS}):`,
      error,
    )
    return false
  }
}

/**
 * Initialize switch game service with retry logic
 */
async function initSwitchGameServiceWithRetry(): Promise<boolean> {
  const status = serviceStatus.switchGame

  // Skip if already initialized
  if (status.initialized) return true

  // Skip if we've exceeded max retries recently
  if (status.failureCount >= MAX_RETRY_ATTEMPTS) {
    const timeSinceLastAttempt = status.lastAttempt
      ? Date.now() - status.lastAttempt.getTime()
      : Infinity

    // Only retry after delay if we've failed too many times
    if (timeSinceLastAttempt < RETRY_DELAY_MS) return false

    // Reset failure count after delay for another round of attempts
    status.failureCount = 0
  }

  status.lastAttempt = new Date()

  try {
    await initializeSwitchGameService()
    status.initialized = true
    status.failureCount = 0
    logger.info('[init] Switch game service initialized')
    return true
  } catch (error) {
    status.failureCount++
    logger.error(
      `[init] Failed to initialize switch game service (attempt ${status.failureCount}/${MAX_RETRY_ATTEMPTS}):`,
      error,
    )
    return false
  }
}

/**
 * Initialize 3DS game service with retry logic
 */
async function initThreeDsGameServiceWithRetry(): Promise<boolean> {
  const status = serviceStatus.threeDsGame

  if (status.initialized) return true

  if (status.failureCount >= MAX_RETRY_ATTEMPTS) {
    const timeSinceLastAttempt = status.lastAttempt
      ? Date.now() - status.lastAttempt.getTime()
      : Infinity

    if (timeSinceLastAttempt < RETRY_DELAY_MS) return false

    status.failureCount = 0
  }

  status.lastAttempt = new Date()

  try {
    await initializeThreeDsGameService()
    status.initialized = true
    status.failureCount = 0
    logger.info('[init] 3DS game service initialized')
    return true
  } catch (error) {
    status.failureCount++
    logger.error(
      `[init] Failed to initialize 3DS game service (attempt ${status.failureCount}/${MAX_RETRY_ATTEMPTS}):`,
      error,
    )
    return false
  }
}

/**
 * Main initialization function that handles all services
 */
export async function initializeServer(): Promise<void> {
  logger.info('[init] Initializing server services')

  const notificationSuccess = await startNotificationWorkerWithRetry()

  // Catalog warmups download external data, so startup does not wait for them.
  void Promise.all([initSwitchGameServiceWithRetry(), initThreeDsGameServiceWithRetry()])
    .then(([switchGameSuccess, threeDsGameSuccess]) => {
      const allSuccess = notificationSuccess && switchGameSuccess && threeDsGameSuccess
      if (allSuccess) {
        logger.info('[init] All server services initialized')
      } else {
        logger.warn(
          '[init] Some services failed to initialize. They will be retried on next access.',
        )
      }
    })
    .catch((error: unknown) => logger.error('[init] Failed to initialize catalog services', error))
}

/**
 * Ensure all services are initialized, retrying if necessary
 */
export async function ensureServicesInitialized(): Promise<void> {
  const promises: Promise<boolean>[] = []

  if (!serviceStatus.notification.initialized) promises.push(startNotificationWorkerWithRetry())

  if (!serviceStatus.switchGame.initialized) promises.push(initSwitchGameServiceWithRetry())

  if (!serviceStatus.threeDsGame.initialized) promises.push(initThreeDsGameServiceWithRetry())

  if (promises.length > 0) await Promise.all(promises)
}

/**
 * Get current status of all services
 */
export function getServiceStatus() {
  return {
    notification: { ...serviceStatus.notification },
    switchGame: { ...serviceStatus.switchGame },
    threeDsGame: { ...serviceStatus.threeDsGame },
  }
}

export function initializeServerOnce(): Promise<void> {
  globalForServices.initializationPromise ??= initializeServer().catch((error: unknown) => {
    globalForServices.initializationPromise = undefined
    logger.error('[init] Failed to initialize server services', error)
    throw error
  })
  return globalForServices.initializationPromise
}
