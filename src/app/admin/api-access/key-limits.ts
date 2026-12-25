import { format } from 'date-fns'
import { API_KEY_LIMITS } from '@/data/constants'
import { type AdminApiKey } from './api-key'

const LIMIT_KEYS = ['monthlyQuota', 'weeklyQuota', 'burstQuota'] as const
const MAX_LIMIT = 1_000_000_000

/** The limits as they are typed. */
export type LimitsDraft = Record<(typeof LIMIT_KEYS)[number] | 'expiresAt', string>
export type LimitsErrors = Partial<Record<keyof LimitsDraft, string>>

export const DEFAULT_LIMITS: LimitsDraft = {
  monthlyQuota: String(API_KEY_LIMITS.DEFAULT_MONTHLY),
  weeklyQuota: String(API_KEY_LIMITS.DEFAULT_WEEKLY),
  burstQuota: String(API_KEY_LIMITS.DEFAULT_BURST_PER_MINUTE),
  expiresAt: '',
}

export function createLimitsDraft(
  key: Pick<AdminApiKey, 'monthlyQuota' | 'weeklyQuota' | 'burstQuota' | 'expiresAt'>,
): LimitsDraft {
  return {
    monthlyQuota: String(key.monthlyQuota),
    weeklyQuota: String(key.weeklyQuota),
    burstQuota: String(key.burstQuota),
    expiresAt: key.expiresAt ? format(key.expiresAt, "yyyy-MM-dd'T'HH:mm") : '',
  }
}

export function getExpiryError(expiresAt: string) {
  if (!expiresAt) return undefined
  const time = new Date(expiresAt).getTime()
  if (Number.isNaN(time)) return 'Enter a date and a time.'
  return time <= Date.now() ? 'Choose a time in the future.' : undefined
}

export function getLimitsErrors(draft: LimitsDraft): LimitsErrors {
  const errors: LimitsErrors = {}
  for (const key of LIMIT_KEYS) {
    if (!/^\d+$/.test(draft[key]) || Number(draft[key]) > MAX_LIMIT) {
      errors[key] = `Enter a whole number from 0 to ${MAX_LIMIT.toLocaleString('en')}.`
    }
  }
  const expiryError = getExpiryError(draft.expiresAt)
  if (expiryError) errors.expiresAt = expiryError
  return errors
}

export function readLimits(draft: LimitsDraft) {
  return {
    monthlyQuota: Number(draft.monthlyQuota),
    weeklyQuota: Number(draft.weeklyQuota),
    burstQuota: Number(draft.burstQuota),
  }
}

export const readExpiry = (expiresAt: string) =>
  expiresAt ? new Date(expiresAt).toISOString() : undefined
