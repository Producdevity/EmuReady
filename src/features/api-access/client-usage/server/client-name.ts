import { MAX_CLIENT_NAME_LENGTH } from '@/features/api-access/client-usage/shared/client-usage.constants'

const UNKNOWN_CLIENT = 'unknown'
const BROWSER_CLIENT = 'browser'

const IOS_ENCODED_SPACE = '%20'
const CLIENT_NAME_PATTERN = /^[a-z][\w .-]*$/i

export function clientName(userAgent: string | null): string {
  if (!userAgent) return UNKNOWN_CLIENT

  const product = userAgent.split(/[/(]/, 1)[0].replaceAll(IOS_ENCODED_SPACE, ' ').trim()
  if (product === 'Mozilla') return BROWSER_CLIENT

  const isName = product.length <= MAX_CLIENT_NAME_LENGTH && CLIENT_NAME_PATTERN.test(product)
  return isName ? product : UNKNOWN_CLIENT
}
