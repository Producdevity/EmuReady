import * as z from 'zod'
import { env } from '@/lib/env'
import { logger } from '@/lib/logger'
import { analyticsEvents, type AnalyticsEventName, type AnalyticsEventParams } from './events'
import { gtag, type GtagParams } from './gtag'

const MAX_VALUE_LENGTH = 100

function toGtagParams(params: Record<string, string | number | boolean | undefined>): GtagParams {
  const result: GtagParams = {}
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue
    result[key] = typeof value === 'string' ? value.slice(0, MAX_VALUE_LENGTH) : value
  }
  return result
}

export function trackEvent<Name extends AnalyticsEventName>(
  name: Name,
  params: AnalyticsEventParams<Name>,
): void {
  if (typeof window === 'undefined') return

  if (!env.IS_PRODUCTION_BUILD) {
    const result = analyticsEvents[name].safeParse(params)
    if (!result.success) {
      if (env.IS_TEST_BUILD) throw result.error
      const error: z.ZodError = result.error
      logger.warn(`[analytics] invalid params for ${name}`, z.flattenError(error))
      return
    }
  }

  const payload = toGtagParams(params)
  if (env.IS_DEVELOPMENT_BUILD) logger.log(`[analytics] ${name}`, payload)
  gtag('event', name, payload)
}
