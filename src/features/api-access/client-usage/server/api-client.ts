import {
  MAX_CLIENT_NAME_LENGTH,
  MAX_CLIENT_VERSION_LENGTH,
} from '@/features/api-access/client-usage/shared/client-usage.constants'
import { getAllowedOrigins } from '@/lib/cors'

export interface ApiClient {
  name: string
  version: string
}

const NO_VERSION = ''
const UNKNOWN: ApiClient = { name: 'unknown', version: NO_VERSION }

const IOS_ENCODED_SPACE = '%20'
const SLASH_BEFORE_VERSION = /^([^/(]+)\/([^\s(]+)/
const SPACE_BEFORE_VERSION = /^([^/(]+?) (v?\d[^\s/(]*)(?=[\s(]|$)/i
const NAME_ONLY = /^([^/(]+)/

const VALID_NAME = /^[a-z][\w .-]*$/i
const VALID_VERSION = /^v?\d[\w.+-]*$/i

function splitUserAgent(userAgent: string): ApiClient {
  const [, name = '', version = NO_VERSION] =
    userAgent.match(SPACE_BEFORE_VERSION) ??
    userAgent.match(SLASH_BEFORE_VERSION) ??
    userAgent.match(NAME_ONLY) ??
    []
  return { name: name.replaceAll(IOS_ENCODED_SPACE, ' ').trim(), version }
}

function isValidName(name: string): boolean {
  return name.length <= MAX_CLIENT_NAME_LENGTH && VALID_NAME.test(name)
}

function isValidVersion(version: string): boolean {
  return version.length <= MAX_CLIENT_VERSION_LENGTH && VALID_VERSION.test(version)
}

function websiteName(origin: string | null): string {
  const isPartner = origin !== null && getAllowedOrigins().includes(origin)
  return (isPartner && URL.parse(origin)?.host) || 'browser'
}

export function identifyApiClient(headers: Headers): ApiClient {
  const { name, version } = splitUserAgent(headers.get('user-agent') ?? '')

  if (name === 'Mozilla') return { name: websiteName(headers.get('origin')), version: NO_VERSION }
  if (!isValidName(name)) return UNKNOWN
  return { name, version: isValidVersion(version) ? version : NO_VERSION }
}
