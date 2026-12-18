import * as Sentry from '@sentry/nextjs'

type LogMessage = Parameters<typeof console.log>[0]
type LogExtra = Parameters<typeof console.log>[1]

function describeError(error: unknown): string | undefined {
  if (error === undefined || error === null) return undefined
  if (typeof error === 'string') return error

  try {
    return JSON.stringify(error)
  } catch {
    return 'Unserializable error'
  }
}

export const logger = {
  log: (message: LogMessage, ...extra: LogExtra) => {
    if (process.env.NODE_ENV === 'production') return
    console.log(`[LOG] ${message}`, ...extra)
  },
  debug: (message: LogMessage, extra?: LogExtra) => {
    if (process.env.NODE_ENV === 'development') {
      console.log(`[DEBUG] ${message}`, extra)
    }
    Sentry.logger.debug(message, extra)
  },

  info: (message: LogMessage, extra?: LogExtra) => {
    console.log(`[INFO] ${message}`, extra)
    Sentry.logger.info(message, extra)
  },

  warn: (message: LogMessage, extra?: LogExtra) => {
    console.warn(`[WARN] ${message}`, extra)
    Sentry.logger.warn(message, extra)
  },

  error: (message: LogMessage, error?: unknown, extra?: LogExtra) => {
    console.error(`[ERROR] ${message}`, error, extra)

    if (error instanceof Error) {
      return Sentry.withScope((scope) => {
        if (extra) scope.setContext('errorContext', extra)
        scope.setLevel('error')
        Sentry.captureException(error, { tags: { errorMessage: message } })
      })
    }
    Sentry.logger.error(message, { ...extra, error: describeError(error) })
  },

  fatal: (message: LogMessage, error?: unknown, extra?: Record<string, unknown>) => {
    console.error(`[FATAL] ${message}`, error, extra)

    if (error instanceof Error) {
      return Sentry.withScope((scope) => {
        if (extra) scope.setContext('fatalContext', extra)
        scope.setLevel('fatal')
        Sentry.captureException(error, {
          tags: {
            fatalError: true,
            errorMessage: message,
          },
        })
      })
    }
    Sentry.logger.fatal(message, { ...extra, error: describeError(error) })
  },
}
