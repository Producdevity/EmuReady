import { type NextRequest } from 'next/server'
import { env } from '@/lib/env'

const PRODUCTION_ORIGINS = [
  'https://emuready.com',
  'https://www.emuready.com',
  'https://dev.emuready.com',
  'https://staging.emuready.com',
]

const PARTNER_ORIGINS = [
  'https://eden-emu.dev',
  'https://eden-emulator-github-io.vercel.app',
  'https://retrocatalog.com',
  'https://steamuready.com',
]

const LOCAL_TEST_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
]

const CORS_ALLOWED_METHODS = 'GET, POST, PUT, DELETE, OPTIONS'
const CORS_ALLOWED_HEADERS = [
  'Content-Type',
  'Authorization',
  'x-api-key',
  'x-auth-token',
  'x-trpc-source',
].join(', ')
const CORS_EXPOSED_HEADERS = [
  'Content-Type',
  'x-trpc-source',
  'Retry-After',
  'X-RateLimit-Limit',
  'X-RateLimit-Window',
].join(', ')

function addMissingOrigins(origins: string[], additionalOrigins: string[]) {
  for (const origin of additionalOrigins) {
    if (!origins.includes(origin)) origins.push(origin)
  }
}

function isLocalAppEnvironment() {
  return (
    env.APP_ENV === 'local' ||
    env.APP_ENV === 'test' ||
    env.IS_DEVELOPMENT_BUILD ||
    env.IS_TEST_BUILD ||
    process.env.PLAYWRIGHT_TEST === 'true'
  )
}

export function getAllowedOrigins(): string[] {
  const envOrigins = process.env.NEXT_PUBLIC_ALLOWED_ORIGINS || process.env.ALLOWED_ORIGINS

  let origins: string[]

  if (envOrigins) {
    origins = envOrigins.split(',').map((origin) => origin.trim())
  } else if (isLocalAppEnvironment()) {
    origins = [...LOCAL_TEST_ORIGINS]
  } else {
    origins = [...PRODUCTION_ORIGINS]
  }

  if (process.env.CI === 'true' || isLocalAppEnvironment()) {
    addMissingOrigins(origins, LOCAL_TEST_ORIGINS)
  }

  if (!isLocalAppEnvironment()) {
    addMissingOrigins(origins, PRODUCTION_ORIGINS)
  }

  addMissingOrigins(origins, PARTNER_ORIGINS)

  const mobileOrigins = ['capacitor://localhost', 'ionic://localhost']
  addMissingOrigins(origins, mobileOrigins)

  const appUrl = process.env.NEXT_PUBLIC_APP_URL
  if (appUrl && !origins.includes(appUrl)) origins.push(appUrl)

  return origins
}

export function getOriginFromUrl(url: string): string | null {
  try {
    const parsedUrl = new URL(url)
    return `${parsedUrl.protocol}//${parsedUrl.host}`
  } catch {
    return null
  }
}

export function isAllowedRequestOrigin(params: {
  allowedOrigins: string[]
  source: string | null
}): boolean {
  if (!params.source) return false

  const sourceOrigin = getOriginFromUrl(params.source)
  if (!sourceOrigin) return params.allowedOrigins.includes(params.source)

  return params.allowedOrigins.includes(sourceOrigin)
}

export function getCORSHeaders(request?: NextRequest): Record<string, string> {
  const allowedOrigins = getAllowedOrigins()
  const origin = request?.headers.get('origin') || ''

  if (env.IS_PUBLIC_PRODUCTION && allowedOrigins.length === 0) {
    console.error('CORS Error: No allowed origins configured in production')
    return {
      'Access-Control-Allow-Origin': 'null',
      'Access-Control-Allow-Methods': CORS_ALLOWED_METHODS,
      'Access-Control-Allow-Headers': CORS_ALLOWED_HEADERS,
      'Access-Control-Expose-Headers': CORS_EXPOSED_HEADERS,
      'Access-Control-Allow-Credentials': 'true',
      Vary: 'Origin',
    }
  }

  const allowOrigin =
    allowedOrigins.length === 0 ? '*' : allowedOrigins.includes(origin) ? origin : 'null'

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': CORS_ALLOWED_METHODS,
    'Access-Control-Allow-Headers': CORS_ALLOWED_HEADERS,
    'Access-Control-Expose-Headers': CORS_EXPOSED_HEADERS,
    'Access-Control-Allow-Credentials': 'true',
    Vary: 'Origin',
  }
}
