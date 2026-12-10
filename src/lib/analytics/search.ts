import { type AnalyticsEventParams } from './events'
import { trackEvent } from './trackEvent'

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/
const LONG_DIGIT_RUN = /\d[\d\s-]{6,}\d/
const GA_PARAM_MAX_LENGTH = 100

/** The term to send with `search`, or null when it may contain an email address or a phone, card or account number. */
export function toTrackableSearchTerm(value: string): string | null {
  const term = value.trim()
  if (EMAIL.test(term) || LONG_DIGIT_RUN.test(term)) return null
  return term.slice(0, GA_PARAM_MAX_LENGTH)
}

export function trackSearch(
  value: string,
  location: AnalyticsEventParams<'search'>['search_location'],
): void {
  const term = toTrackableSearchTerm(value)
  if (term) trackEvent('search', { search_term: term, search_location: location })
}
