import { initTRPC } from '@trpc/server'
import { type FetchCreateContextFnOptions } from '@trpc/server/adapters/fetch'
import superjson from 'superjson'
import { z, ZodError } from 'zod'
import { type AuthorizedKey } from '@/features/api-access/request-limits/server/api-key-cache'
import { getLimitHeaders } from '@/features/api-access/request-limits/server/limit-headers'
import { getSerializableAppError } from '@/lib/app-error-cause'
import { AppError } from '@/lib/errors'
import { prisma } from '@/server/db'
import { createApiAccessService } from '@/server/services/api-access.service'
import { type Nullable } from '@/types/utils'
import { hasPermission, PERMISSIONS, roleIncludesRole } from '@/utils/permission-system'
import { Role } from '@orm/client'
import { type MobileClient } from './mobile-client'
import { throwDomainErrorAsTRPCError, withTRPCErrors } from './trpc-errors'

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

type CreateMobileContextOptions = {
  session: Nullable<Session>
  apiKey: AuthorizedKey | null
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

export async function createMobileTRPCFetchContext(
  opts: FetchCreateContextFnOptions,
  client: MobileClient,
) {
  return withTRPCErrors(async () => {
    if (client.hasInvalidAuthorization) AppError.unauthorized('Invalid API key')

    if (client.apiKey) {
      const usage = await createApiAccessService(prisma).consumeRequest(client.apiKey)
      if (usage) {
        for (const [name, value] of Object.entries(getLimitHeaders(usage))) {
          opts.resHeaders.set(name, value)
        }
        if (!usage.isAllowed) AppError.tooManyRequests()
      }
    }

    const session = await createSessionForClerkUser(client.clerkUserId)
    return createInnerMobileContext({ session, apiKey: client.apiKey, headers: opts.req.headers })
  })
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

export const mobilePublicProcedure = mt.procedure.use(async ({ next }) =>
  throwDomainErrorAsTRPCError(await next()),
)

export const mobileProtectedProcedure = mobilePublicProcedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) AppError.unauthorized()

  return next({
    ctx: { session: { ...ctx.session, user: ctx.session.user } },
  })
})

export const mobileAdminProcedure = mobilePublicProcedure.use(({ ctx, next }) => {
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

export const mobileDeveloperProcedure = mobilePublicProcedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) {
    AppError.unauthorized()
  }

  if (!roleIncludesRole(ctx.session.user.role, Role.DEVELOPER)) {
    AppError.insufficientRole(Role.DEVELOPER)
  }

  return next({
    ctx: {
      session: { ...ctx.session, user: ctx.session.user },
    },
  })
})

function mobilePermissionProcedure(requiredPermission: string) {
  return mobileProtectedProcedure.use(({ ctx, next }) => {
    return hasPermission(ctx.session.user.permissions, requiredPermission)
      ? next({ ctx: { ...ctx, session: { ...ctx.session, user: ctx.session.user } } })
      : AppError.insufficientPermissions(requiredPermission)
  })
}
export const mobileCreateListingProcedure = mobilePermissionProcedure(PERMISSIONS.CREATE_LISTING)
export const mobileManageUsersProcedure = mobilePermissionProcedure(PERMISSIONS.MANAGE_USERS)
export const mobileViewStatisticsProcedure = mobilePermissionProcedure(PERMISSIONS.VIEW_STATISTICS)
export const mobileApproveGamesProcedure = mobilePermissionProcedure(PERMISSIONS.APPROVE_GAMES)
