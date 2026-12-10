import { type z } from 'zod'
import storageKeys from '@/data/storageKeys'
import { CookiePreferencesSchema } from '@/schemas/preferences'

type CookiePreferences = z.output<typeof CookiePreferencesSchema>

/** The cookie banner choice, or null when the visitor has not chosen yet. */
export function readStoredCookiePreferences(): CookiePreferences | null {
  if (typeof window === 'undefined') return null
  try {
    const consented: unknown = JSON.parse(
      localStorage.getItem(storageKeys.cookies.consent) ?? 'false',
    )
    if (consented !== true) return null
    const stored: unknown = JSON.parse(
      localStorage.getItem(storageKeys.cookies.preferences) ?? 'null',
    )
    const parsed = CookiePreferencesSchema.safeParse(stored)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}
