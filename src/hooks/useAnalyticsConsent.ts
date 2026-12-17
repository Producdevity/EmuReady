import storageKeys from '@/data/storageKeys'
import { BooleanPreferenceSchema, SavedCookiePreferencesSchema } from '@/schemas/preferences'
import { useLocalStorage } from './useLocalStorage'

export function useAnalyticsConsent(): boolean {
  const [consented] = useLocalStorage(storageKeys.cookies.consent, false, BooleanPreferenceSchema)
  const [preferences] = useLocalStorage(
    storageKeys.cookies.preferences,
    null,
    SavedCookiePreferencesSchema,
  )
  return consented && preferences?.analytics === true
}
