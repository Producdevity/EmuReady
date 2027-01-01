import { startNotificationWorker } from '@/features/notifications/server/worker/notification.worker'
import { startReportRetention } from '@/features/reports/delete/server/report-retention.job'
import { logger } from '@/lib/logger'
import { prisma } from '@/server/db'
import { initializeSwitchGameService } from './utils/switchGameInit'
import { loadThreeDsCatalog } from './utils/threeDsGameSearch'

declare global {
  var serverInitialization: Promise<void> | undefined
}

const isTestEnvironment =
  process.env.NODE_ENV === 'test' ||
  process.env.CI === 'true' ||
  process.env.PWTEST_SKIP_WEBSERVER === '1' ||
  process.env.PLAYWRIGHT_TEST === 'true'

function startNotifications(): void {
  const isRunning = startNotificationWorker(prisma)
  logger.info(
    isRunning
      ? '[init] Notification worker started'
      : '[init] Notification worker is off (NOTIFICATIONS_WORKER=off)',
  )
}

async function startSwitchGames(): Promise<void> {
  try {
    await initializeSwitchGameService()
    logger.info('[init] Switch game service initialized')
  } catch (error) {
    logger.error('[init] Failed to initialize the Switch game service', error)
  }
}

async function initializeServer(): Promise<void> {
  logger.info('[init] Initializing server services')

  startNotifications()
  startReportRetention(prisma)

  // Catalog warmups download external data, so startup does not wait for them.
  if (!isTestEnvironment) void loadThreeDsCatalog()
  void startSwitchGames()
}

export function initializeServerOnce(): Promise<void> {
  globalThis.serverInitialization ??= initializeServer().catch((error: unknown) => {
    globalThis.serverInitialization = undefined
    logger.error('[init] Failed to initialize server services', error)
    throw error
  })
  return globalThis.serverInitialization
}
