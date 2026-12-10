import storageKeys from '@/data/storageKeys'
import { readStoredCookiePreferences } from '@/lib/consent'
import { env } from '@/lib/env'
import { getPageContext } from './pageContext'

type GtagValue = string | number | boolean
export type GtagParams = Record<string, GtagValue>
type ConsentValue = 'granted' | 'denied'
type ConsentParams = {
  analytics_storage: ConsentValue
  ad_storage?: ConsentValue
  ad_user_data?: ConsentValue
  ad_personalization?: ConsentValue
}

type GtagCommand =
  | [command: 'event', eventName: string, params: GtagParams]
  | [command: 'set', params: GtagParams]
  | [command: 'set', target: 'user_properties', params: GtagParams]

type GtagSetupCommand =
  | [command: 'js', date: Date]
  | [command: 'config', measurementId: string, params: GtagParams]
  | [command: 'consent', action: 'default' | 'update', params: ConsentParams]

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: GtagCommand | GtagSetupCommand) => void
  }
}

const GOOGLE_TAG_URL = 'https://www.googletagmanager.com/gtag/js'

let state: 'idle' | 'active' | 'revoked' = 'idle'

function measurementId(): string | null {
  return env.ENABLE_ANALYTICS && env.GA_ID ? env.GA_ID : null
}

export function hasAnalyticsConsent(): boolean {
  return readStoredCookiePreferences()?.analytics === true
}

/** Needs the queue stub from `GoogleTag`; without it nothing is loaded. */
function load(id: string): boolean {
  if (!window.gtag) return false
  window.gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  })
  window.gtag('js', new Date())
  // Page effects can send events before PageViewTracker. `config` would override later `set` calls.
  window.gtag('set', getPageContext())
  window.gtag('config', id, { send_page_view: false })
  const script = document.createElement('script')
  script.async = true
  script.src = `${GOOGLE_TAG_URL}?id=${encodeURIComponent(id)}`
  document.head.appendChild(script)
  return true
}

/**
 * Basic Consent Mode: nothing is fetched from or sent to Google until the visitor accepts
 * analytics cookies. The tag loads on the first call after that.
 */
export function gtag(...args: GtagCommand): void {
  if (typeof window === 'undefined') return
  const id = measurementId()
  if (!id || !hasAnalyticsConsent()) return
  if (state === 'idle' && !load(id)) return
  if (state === 'revoked') {
    Reflect.set(window, `ga-disable-${id}`, false)
    window.gtag?.('consent', 'update', { analytics_storage: 'granted' })
  }
  state = 'active'
  window.gtag?.(...args)
}

function deleteGoogleAnalyticsCookies(): void {
  const names = document.cookie
    .split(';')
    .map((cookie) => cookie.split('=')[0]?.trim() ?? '')
    .filter((name) => name === '_ga' || name.startsWith('_ga_'))
  const labels = window.location.hostname.split('.')
  const domains = labels.map((_, index) => labels.slice(index).join('.'))
  for (const name of names) {
    document.cookie = `${name}=; Max-Age=0; path=/`
    for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/; domain=${domain}`
  }
}

/** Stops Google Analytics for this page and removes what it stored, after an opt-out. */
export function revokeAnalytics(): void {
  if (typeof window === 'undefined') return
  const id = measurementId()
  if (id && state === 'active') {
    window.gtag?.('consent', 'update', { analytics_storage: 'denied' })
    Reflect.set(window, `ga-disable-${id}`, true)
    state = 'revoked'
  }
  deleteGoogleAnalyticsCookies()
  try {
    localStorage.removeItem(storageKeys.analytics.trackedSessionId)
  } catch {
    // Storage can be unavailable (private mode); there is then nothing to remove.
  }
}

export function setAnalyticsUserProperties(properties: { signed_in: boolean; user_role: string }) {
  gtag('set', 'user_properties', properties)
}
