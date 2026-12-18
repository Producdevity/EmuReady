import { verifyToken } from '@clerk/backend'
import { initTRPC } from '@trpc/server'
import { type FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch'
import superjson from 'superjson'
import { z, ZodError } from 'zod'
import { getSerializableAppError } from '@/lib/app-error-cause'
import { AppError } from '@/lib/errors'
import { prisma } from '@/server/db'
import { ApiAccessService } from '@/server/services/api-access.service'
import { type Nullable } from '@/types/utils'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { hasRolePermission } from '@/utils/permissions'
import { Role } from '@orm/client'
import type { ApiKeyWithUser } from '@/server/repositories/api-keys.repository'

type User = {
  id: string
  email: string | null
  name: string | null
  role: Role
  permissions: string[]
  showNsfw: boolean
}

type Session = {
  user: User
}

type ApiKeyCredential = {
  rawKey: string
  source: 'header' | 'authorization'
}

type CreateMobileContextOptions = {
  session: Nullable<Session>
  apiKey: ApiKeyWithUser | null
  headers?: Headers
}

function createInnerMobileContext(opts: CreateMobileContextOptions) {
  return {
    session: opts.session,
    viewerId: opts.session?.user.id ?? null,
    prisma,
    headers: opts.headers,
    apiKey: opts.apiKey,
  }
}

async function getPermissionsForRole(role: Role): Promise<string[]> {
  const rolePermissions = await prisma.rolePermission.findMany({
    where: { role },
    include: { permission: { select: { key: true } } },
  })

  return rolePermissions.map((rp) => rp.permission.key)
}

async function createSessionForClerkUser(clerkUserId: string | null): Promise<Nullable<Session>> {
  if (!clerkUserId) return null

  const user = await prisma.user.findUnique({
    where: { clerkId: clerkUserId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      settings: { select: { showNsfw: true } },
    },
  })

  if (!user) return null

  const permissions = await getPermissionsForRole(user.role)

  return {
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      permissions,
      showNsfw: user.settings?.showNsfw ?? false,
    },
  }
}

function extractApiKey(headers: Headers): ApiKeyCredential | null {
  const headerCandidates = [headers.get('x-api-key'), headers.get('X-API-Key')]
  for (const candidate of headerCandidates) {
    if (candidate && candidate.trim()) {
      return {
        rawKey: candidate.trim(),
        source: 'header',
      }
    }
  }

  const authorization = headers.get('authorization') || headers.get('Authorization')
  if (authorization && authorization.startsWith('ApiKey ')) {
    const rawKey = authorization.slice('ApiKey '.length).trim()
    if (rawKey) {
      return {
        rawKey,
        source: 'authorization',
      }
    }
  }

  return null
}

async function resolveApiKey(headers: Headers): Promise<ApiKeyWithUser | null> {
  const credential = extractApiKey(headers)
  if (!credential) return null

  const apiAccessService = new ApiAccessService(prisma)
  const apiKey = await apiAccessService.authorize(credential.rawKey)
  if (apiKey) return apiKey

  if (credential.source === 'authorization') AppError.unauthorized('Invalid API key')

  // Installed EmuReadyApp builds send a stale x-api-key next to Bearer auth, so an unknown key falls
  // through to Bearer or anonymous access and is never an access boundary. Remove once the minimum
  // supported app version no longer sends it.
  return null
}

function getBearerToken(headers: Headers): string | null {
  const authHeader = headers.get('authorization') || headers.get('Authorization')
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null

  return authHeader.slice('Bearer '.length)
}

async function resolveClerkSessionFromHeaders(headers: Headers): Promise<string | null> {
  const token = getBearerToken(headers)
  if (!token) return null

  try {
    const secretKey = process.env.CLERK_SECRET_KEY!

    if (process.env.NODE_ENV === 'production' && secretKey.startsWith('sk_test_')) {
      console.warn('Warning: Using test secret key in production environment')
    }

    const payload = await verifyToken(token, {
      secretKey,
      skipJwksCache: false,
      clockSkewInMs: 60000,
    })

    return payload.sub
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('Mobile JWT token verification failed:', error)
    }

    if (process.env.NODE_ENV === 'production' && error instanceof Error) {
      console.error('Mobile auth error:', error.message)
      if (error.message.includes('signature')) {
        console.error(
          'Token signature mismatch - check if CLERK_SECRET_KEY matches the token environment (live vs test)',
        )
      }
    }
  }

  return null
}

// App builds shipped with a bundled API key, so a key identifies a client and never signs anyone in.
async function createAuthenticatedContext(clerkUserId: string | null, headers: Headers) {
  const apiKey = await resolveApiKey(headers)
  const session = await createSessionForClerkUser(clerkUserId)

  return createInnerMobileContext({ session, apiKey, headers })
}

export async function createMobileTRPCFetchContext(opts: FetchCreateContextFnOptions) {
  const headers = opts.req.headers

  const clerkUserId = await resolveClerkSessionFromHeaders(headers)

  return createAuthenticatedContext(clerkUserId, headers)
}

const mt = initTRPC.context<typeof createMobileTRPCFetchContext>().create({
  transformer: superjson,
  errorFormatter(ctx) {
    return {
      ...ctx.shape,
      data: {
        ...ctx.shape.data,
        appError: getSerializableAppError(ctx.error.cause),
        zodError: ctx.error.cause instanceof ZodError ? z.flattenError(ctx.error.cause) : null,
      },
    }
  },
})

export const createMobileTRPCRouter = mt.router

const mobileRateLimitMiddleware = mt.middleware(async ({ ctx, next }) => {
  // TODO(EMU-125): decide whether an API key raises the rate limit.
  if (ctx.apiKey) {
    const apiAccessService = new ApiAccessService(ctx.prisma)
    await apiAccessService.consumeRequest(ctx.apiKey)
  }

  return next()
})

export const mobilePublicProcedure = mt.procedure.use(mobileRateLimitMiddleware)

export const mobileProtectedProcedure = mt.procedure
  .use(mobileRateLimitMiddleware)
  .use(({ ctx, next }) => {
    if (!ctx.session?.user) AppError.unauthorized()

    return next({
      ctx: { session: { ...ctx.session, user: ctx.session.user } },
    })
  })

export const mobileAdminProcedure = mt.procedure
  .use(mobileRateLimitMiddleware)
  .use(({ ctx, next }) => {
    if (!ctx.session?.user) {
      AppError.unauthorized()
    }

    if (ctx.session.user.role !== Role.ADMIN && ctx.session.user.role !== Role.SUPER_ADMIN) {
      AppError.insufficientRole(Role.ADMIN)
    }

    return next({
      ctx: {
        session: { ...ctx.session, user: ctx.session.user },
      },
    })
  })

export const mobileDeveloperProcedure = mt.procedure
  .use(mobileRateLimitMiddleware)
  .use(({ ctx, next }) => {
    if (!ctx.session?.user) {
      AppError.unauthorized()
    }

    if (!hasRolePermission(ctx.session.user.role, Role.DEVELOPER)) {
      AppError.insufficientRole(Role.DEVELOPER)
    }

    return next({
      ctx: {
        session: { ...ctx.session, user: ctx.session.user },
      },
    })
  })

export function mobilePermissionProcedure(requiredPermission: string) {
  return mobileProtectedProcedure.use(({ ctx, next }) => {
    return hasPermission(ctx.session.user.permissions, requiredPermission)
      ? next({ ctx: { ...ctx, session: { ...ctx.session, user: ctx.session.user } } })
      : AppError.insufficientPermissions(requiredPermission)
  })
}
export const mobileCreateListingProcedure = mobilePermissionProcedure(PERMISSIONS.CREATE_LISTING)
export const mobileApproveListingsProcedure = mobilePermissionProcedure(
  PERMISSIONS.APPROVE_LISTINGS,
)
export const mobileManageUsersProcedure = mobilePermissionProcedure(PERMISSIONS.MANAGE_USERS)
export const mobileViewStatisticsProcedure = mobilePermissionProcedure(PERMISSIONS.VIEW_STATISTICS)
export const mobileApproveGamesProcedure = mobilePermissionProcedure(PERMISSIONS.APPROVE_GAMES)
