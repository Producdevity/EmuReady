import { USER_PROFILE_TITLE } from '@/lib/seo/metadata'
import { getContentGroup } from './contentGroup'

const ATTRIBUTION_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'gclid',
]

function withoutUserId(pathname: string): string {
  return pathname.replace(/^\/users\/[^/]+/, '/users/:id')
}

/** Keeps campaign params, drops the rest of the query (search text) and profile user IDs. */
function sanitizePageLocation(url: URL): string {
  const kept = new URLSearchParams()
  for (const name of ATTRIBUTION_PARAMS) {
    const value = url.searchParams.get(name)
    if (value !== null) kept.set(name, value)
  }
  const query = kept.toString()
  return `${url.origin}${withoutUserId(url.pathname)}${query ? `?${query}` : ''}`
}

/** Other sites are reduced to their host, which is all that source attribution needs. */
function sanitizeReferrer(referrer: string): string {
  try {
    const url = new URL(referrer)
    if (url.origin === window.location.origin) return `${url.origin}${withoutUserId(url.pathname)}`
    return `${url.protocol}//${url.host}/`
  } catch {
    return ''
  }
}

// The title can lag behind the URL during a client navigation, so check both.
function pageTitle(contentGroup: string): string {
  const isProfile = contentGroup === 'user_profile' || document.title.includes(USER_PROFILE_TITLE)
  return isProfile ? USER_PROFILE_TITLE : document.title
}

/** Page fields for Google Analytics, without search text or anything that identifies a user. */
export function getPageContext() {
  const contentGroup = getContentGroup(window.location.pathname)
  return {
    page_location: sanitizePageLocation(new URL(window.location.href)),
    page_title: pageTitle(contentGroup),
    page_referrer: sanitizeReferrer(document.referrer),
    content_group: contentGroup,
  }
}
