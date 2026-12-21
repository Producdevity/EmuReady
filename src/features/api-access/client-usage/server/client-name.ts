import { MAX_CLIENT_NAME_LENGTH } from '../shared/client-usage.constants'

const UNKNOWN_CLIENT = 'unknown'
const BROWSER_CLIENT = 'browser'

const CLIENT_NAME_PATTERN = /^[a-z][\w .-]*$/i

// Keeps only the app name, not the version, operating system or device that follow it.
export function clientName(userAgent: string | null): string {
  if (!userAgent) return UNKNOWN_CLIENT

  // iOS writes an app name's spaces as %20.
  const product = userAgent.split(/[/(]/, 1)[0].replaceAll('%20', ' ').trim()
  if (product === 'Mozilla') return BROWSER_CLIENT

  const isName = product.length <= MAX_CLIENT_NAME_LENGTH && CLIENT_NAME_PATTERN.test(product)
  return isName ? product : UNKNOWN_CLIENT
}
