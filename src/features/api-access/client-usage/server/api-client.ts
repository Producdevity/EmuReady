import {
  MAX_CLIENT_NAME_LENGTH,
  MAX_CLIENT_VERSION_LENGTH,
} from '@/features/api-access/client-usage/shared/client-usage.constants'

export interface ApiClient {
  name: string
  version: string
}

const NO_VERSION = ''
const BROWSER: ApiClient = { name: 'browser', version: NO_VERSION }
const UNKNOWN: ApiClient = { name: 'unknown', version: NO_VERSION }

const IOS_ENCODED_SPACE = '%20'
const PRODUCT_PATTERN = /^([^/(]+)(?:\/([^\s(]+))?/
const NAME_PATTERN = /^[a-z][\w .-]*$/i
const VERSION_PATTERN = /^\w[\w.+-]*$/

function isValidName(name: string): boolean {
  return name.length <= MAX_CLIENT_NAME_LENGTH && NAME_PATTERN.test(name)
}

function isValidVersion(version: string): boolean {
  return version.length <= MAX_CLIENT_VERSION_LENGTH && VERSION_PATTERN.test(version)
}

export function parseApiClient(userAgent: string | null): ApiClient {
  const [, product = '', version = NO_VERSION] = userAgent?.match(PRODUCT_PATTERN) ?? []
  const name = product.replaceAll(IOS_ENCODED_SPACE, ' ').trim()

  if (name === 'Mozilla') return BROWSER
  if (!isValidName(name)) return UNKNOWN
  return { name, version: isValidVersion(version) ? version : NO_VERSION }
}
