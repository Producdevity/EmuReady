'use client'

import { useEffect } from 'react'
import storageKeys from '@/data/storageKeys'
import { revokeAnalytics } from '@/lib/analytics'
import { readStoredCookiePreferences } from '@/lib/consent'
import { updatePerformanceMonitoringConsent } from '@/lib/monitoring'

const CONSENT_KEYS: string[] = [storageKeys.cookies.consent, storageKeys.cookies.preferences]

function applyStoredConsent() {
  const preferences = readStoredCookiePreferences()
  if (!preferences?.analytics) revokeAnalytics()
  updatePerformanceMonitoringConsent(preferences?.performance === true)
}

/**
 * Applies the saved cookie choice on load and whenever it changes, in this tab or another one.
 * `pageshow` covers pages restored from the back/forward cache, which miss storage events.
 */
function ConsentSync() {
  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === null || CONSENT_KEYS.includes(event.key)) applyStoredConsent()
    }
    applyStoredConsent()
    window.addEventListener('storage', onStorage)
    window.addEventListener('pageshow', applyStoredConsent)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pageshow', applyStoredConsent)
    }
  }, [])

  return null
}

export default ConsentSync
