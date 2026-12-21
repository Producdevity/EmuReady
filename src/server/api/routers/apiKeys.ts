import { maskApiKey } from '@/lib/security/apiKey'
import {
  AdminCreateApiKeySchema,
  DeveloperCreateApiKeySchema,
  DeveloperListApiKeysSchema,
  GetApiKeyUsageSchema,
  ListApiKeysSchema,
  RevokeApiKeySchema,
  RotateApiKeySchema,
  UpdateApiKeyQuotaSchema,
} from '@/schemas/apiAccess'
import {
  adminProcedure,
  createTRPCRouter,
  developerProcedure,
  superAdminProcedure,
} from '@/server/api/trpc'
import { createApiAccessService } from '@/server/services/api-access.service'
import type { ApiKeyWithUser } from '@/server/repositories/api-keys.repository'

function mapApiKey(apiKey: ApiKeyWithUser) {
  return {
    id: apiKey.id,
    name: apiKey.name,
    prefix: apiKey.prefix,
    monthlyQuota: apiKey.monthlyQuota,
    weeklyQuota: apiKey.weeklyQuota,
    burstQuota: apiKey.burstQuota,
    requestCount: apiKey.requestCount,
    isSystemKey: apiKey.isSystemKey,
    expiresAt: apiKey.expiresAt,
    revokedAt: apiKey.revokedAt,
    lastUsedAt: apiKey.lastUsedAt,
    createdAt: apiKey.createdAt,
    updatedAt: apiKey.updatedAt,
    user: {
      id: apiKey.user.id,
      email: apiKey.user.email,
      name: apiKey.user.name,
      role: apiKey.user.role,
    },
  }
}

function mapIssuedKey({ apiKey, plaintext }: { apiKey: ApiKeyWithUser; plaintext: string }) {
  return { apiKey: mapApiKey(apiKey), plaintext, masked: maskApiKey(plaintext) }
}

export const apiKeysRouter = createTRPCRouter({
  create: adminProcedure
    .input(DeveloperCreateApiKeySchema)
    .mutation(async ({ ctx, input }) =>
      mapIssuedKey(
        await createApiAccessService(ctx.prisma).createKeyForUser(ctx.session.user.id, input),
      ),
    ),

  listMine: developerProcedure
    .input(DeveloperListApiKeysSchema.optional())
    .query(async ({ ctx, input }) => {
      const { keys, pagination } = await createApiAccessService(ctx.prisma).list({
        ...input,
        userId: ctx.session.user.id,
      })
      return { keys: keys.map(mapApiKey), pagination }
    }),

  rotate: developerProcedure
    .input(RotateApiKeySchema)
    .mutation(async ({ ctx, input }) =>
      mapIssuedKey(await createApiAccessService(ctx.prisma).rotateKey(ctx.session.user, input.id)),
    ),

  revoke: developerProcedure.input(RevokeApiKeySchema).mutation(async ({ ctx, input }) => {
    await createApiAccessService(ctx.prisma).revokeKey(ctx.session.user, input.id)
    return { success: true }
  }),

  usage: developerProcedure
    .input(GetApiKeyUsageSchema)
    .query(({ ctx, input }) =>
      createApiAccessService(ctx.prisma).getOwnUsageSeries(ctx.session.user, input),
    ),

  adminList: adminProcedure.input(ListApiKeysSchema).query(async ({ ctx, input }) => {
    const { keys, pagination } = await createApiAccessService(ctx.prisma).list(input)
    return { keys: keys.map(mapApiKey), pagination }
  }),

  adminCreate: adminProcedure
    .input(AdminCreateApiKeySchema)
    .mutation(async ({ ctx, input }) =>
      mapIssuedKey(
        await createApiAccessService(ctx.prisma).createKeyAsAdmin(ctx.session.user, input),
      ),
    ),

  adminUpdateQuota: adminProcedure
    .input(UpdateApiKeyQuotaSchema)
    .mutation(async ({ ctx, input }) =>
      mapApiKey(await createApiAccessService(ctx.prisma).updateQuota(input)),
    ),

  adminRotate: adminProcedure
    .input(RotateApiKeySchema)
    .mutation(async ({ ctx, input }) =>
      mapIssuedKey(await createApiAccessService(ctx.prisma).rotateKey(ctx.session.user, input.id)),
    ),

  adminRevoke: adminProcedure.input(RevokeApiKeySchema).mutation(async ({ ctx, input }) => {
    await createApiAccessService(ctx.prisma).revokeKey(ctx.session.user, input.id)
    return { success: true }
  }),

  adminUsage: adminProcedure
    .input(GetApiKeyUsageSchema)
    .query(({ ctx, input }) => createApiAccessService(ctx.prisma).getUsageSeries(input)),

  adminSystemKeys: superAdminProcedure.query(async ({ ctx }) => {
    const { keys } = await createApiAccessService(ctx.prisma).list({ includeRevoked: true })
    return keys.filter((key) => key.isSystemKey).map(mapApiKey)
  }),

  myStats: developerProcedure.query(({ ctx }) =>
    createApiAccessService(ctx.prisma).getDeveloperStats(ctx.session.user.id),
  ),

  adminStats: adminProcedure.query(({ ctx }) => createApiAccessService(ctx.prisma).getAdminStats()),
})
