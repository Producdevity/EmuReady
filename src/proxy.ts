import { clerkMiddleware } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { getClientIdentifier } from '@/lib/client-identifier'
import { getAllowedOrigins, getOriginFromUrl, isAllowedRequestOrigin } from '@/lib/cors'
import { env } from '@/lib/env'
import { getCatalogRedirect } from '@/lib/old-catalog-address'
import type { NextRequest, NextFetchEvent } from 'next/server'

const DEV_NO_STORE_HOSTS = new Set(['dev.emuready.com'])

function applyDevNoStoreHeader<T extends NextResponse | Response>(
  response: T,
  req: NextRequest,
): T {
  const host = req.headers.get('host')
  if (!host) return response

  const hostname = host.split(':')[0]
  if (!DEV_NO_STORE_HOSTS.has(hostname)) return response

  response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate')
  response.headers.set('Pragma', 'no-cache')
  return response
}

function hasRequestOriginMetadata(req: NextRequest): boolean {
  return Boolean(req.headers.get('origin') || req.headers.get('referer'))
}

function isValidOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin')
  const referer = req.headers.get('referer')

  const allowedOrigins = getAllowedOrigins()

  if (isSameOriginSource(req, origin) || isSameOriginSource(req, referer)) {
    return true
  }

  if (isAllowedRequestOrigin({ allowedOrigins, source: origin })) {
    return true
  }

  if (isAllowedRequestOrigin({ allowedOrigins, source: referer })) {
    return true
  }

  if (!origin && !referer) {
    const apiKey = req.headers.get('x-api-key')
    const internalApiKey = process.env.INTERNAL_API_KEY
    return Boolean(internalApiKey && apiKey === internalApiKey)
  }

  return false
}

function isMobileTRPCPath(pathname: string): boolean {
  return pathname.startsWith('/api/mobile/trpc/') || pathname.startsWith('/api/trpc/mobile.')
}

function isProtectedTRPCPath(pathname: string): boolean {
  return pathname.startsWith('/api/trpc/') || pathname.startsWith('/api/mobile/trpc/')
}

function isSameOriginSource(req: NextRequest, source: string | null): boolean {
  const sourceOrigin = getOriginFromUrl(source ?? '')
  if (!sourceOrigin) return false

  const host = req.headers.get('host')
  if (!host) return false

  return sourceOrigin === `${req.nextUrl.protocol}//${host}`
}

function protectTRPCAPI(req: NextRequest): NextResponse | null {
  const pathname = req.nextUrl.pathname
  const isMobileTRPC = isMobileTRPCPath(pathname)

  if (!isProtectedTRPCPath(pathname)) return null

  if (isMobileTRPC && req.method === 'OPTIONS') return null

  const hasInvalidOrigin =
    !env.IS_AUTOMATED_TEST &&
    (isMobileTRPC ? hasRequestOriginMetadata(req) && !isValidOrigin(req) : !isValidOrigin(req))

  if (hasInvalidOrigin) {
    console.warn(
      `Invalid origin for client: ${getClientIdentifier(req.headers)}, origin: ${req.headers.get('origin')}, referer: ${req.headers.get('referer')}, path: ${pathname}`,
    )
    return applyDevNoStoreHeader(
      NextResponse.json(
        { error: 'Access denied. Invalid origin.' },
        {
          status: 403,
          headers: {
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
          },
        },
      ),
      req,
    )
  }

  const response = applyDevNoStoreHeader(NextResponse.next(), req)
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  return response
}

// Admin pages check sign-in themselves with auth.protect(); enforced by emuready/require-admin-auth.
const handleClerkAuth = clerkMiddleware((_auth, req) => protectTRPCAPI(req) ?? undefined)

export async function proxy(req: NextRequest, evt: NextFetchEvent) {
  const pathname = req.nextUrl.pathname

  if (pathname === '/api/mobile/auth') {
    const response = await handleClerkAuth(req, evt)
    if (!response) return applyDevNoStoreHeader(NextResponse.next(), req)
    return applyDevNoStoreHeader(response, req)
  }

  if (pathname.startsWith('/api/mobile/')) {
    const apiProtectionResponse = protectTRPCAPI(req)
    if (apiProtectionResponse) return apiProtectionResponse
    return applyDevNoStoreHeader(NextResponse.next(), req)
  }

  if (pathname.startsWith('/api/webhooks/')) {
    return applyDevNoStoreHeader(NextResponse.next(), req)
  }

  const catalogRedirect = getCatalogRedirect(pathname, req.nextUrl.searchParams)
  if (catalogRedirect) {
    return applyDevNoStoreHeader(NextResponse.redirect(new URL(catalogRedirect, req.url), 308), req)
  }

  const response = await handleClerkAuth(req, evt)
  if (!response) {
    return applyDevNoStoreHeader(NextResponse.next(), req)
  }
  return applyDevNoStoreHeader(response, req)
}

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
}
