import { API_KEY_LIMITS } from '@/data/constants'
import {
  apiKeyCache,
  clearApiKeyCache,
  type AuthorizedKey,
} from '@/features/api-access/request-limits/server/api-key-cache'
import { AppError, ResourceError } from '@/lib/errors'
import { generateApiKey, parseApiKey, verifyApiKey } from '@/lib/security/apiKey'
import {
  type AdminCreateApiKeyInput,
  type CreateApiKeyInput,
  type ListApiKeysInput,
  type UpdateApiKeyQuotaInput,
  type GetApiKeyUsageInput,
} from '@/schemas/apiAccess'
import { type RoleHolder } from '@/server/auth/actor'
import {
  ApiKeysRepository,
  ApiKeyUsageRepository,
  type ApiKeyWithUser,
  getUsageWindow,
} from '@/server/repositories/api-keys.repository'
import { type LimitDecision } from '@/server/utils/request-limit'
import { roleIncludesRole } from '@/utils/permission-system'
import { type PrismaClient, ApiUsagePeriod, Role } from '@orm/client'

interface KeyQuota {
  period: ApiUsagePeriod
  limit: number
}

class QuotaExceededError extends Error {
  constructor(readonly quota: KeyQuota) {
    super('The quota of the API key is used up')
  }
}

/** From the shortest to the longest window. */
function getQuotas(key: AuthorizedKey): KeyQuota[] {
  if (key.isSystemKey) return []
  return [
    { period: ApiUsagePeriod.MINUTE, limit: key.burstQuota },
    { period: ApiUsagePeriod.WEEK, limit: key.weeklyQuota },
    { period: ApiUsagePeriod.MONTH, limit: key.monthlyQuota },
  ].filter((quota) => quota.limit > 0)
}

export const hasOwnQuota = (key: AuthorizedKey) => getQuotas(key).length > 0

interface GenerateKeyResult {
  apiKey: ApiKeyWithUser
  plaintext: string
}

function assertCanUseKey(actor: RoleHolder, key: ApiKeyWithUser) {
  if (key.user.id !== actor.id && !roleIncludesRole(actor.role, Role.ADMIN)) AppError.forbidden()
}

function assertCanWriteKey(actor: RoleHolder, key: { isSystemKey?: boolean }) {
  if (key.isSystemKey && !roleIncludesRole(actor.role, Role.SUPER_ADMIN)) {
    AppError.insufficientRole(Role.SUPER_ADMIN)
  }
}

class ApiAccessService {
  private readonly apiKeys: ApiKeysRepository
  private readonly usage: ApiKeyUsageRepository

  constructor(private readonly prisma: PrismaClient) {
    this.apiKeys = new ApiKeysRepository(prisma)
    this.usage = new ApiKeyUsageRepository(prisma)
  }

  async createKeyForUser(
    userId: string,
    input: CreateApiKeyInput = {},
  ): Promise<GenerateKeyResult> {
    const generated = generateApiKey()

    const monthlyQuota = input.monthlyQuota ?? API_KEY_LIMITS.DEFAULT_MONTHLY
    const weeklyQuota = input.weeklyQuota ?? API_KEY_LIMITS.DEFAULT_WEEKLY
    const burstQuota = input.burstQuota ?? API_KEY_LIMITS.DEFAULT_BURST_PER_MINUTE

    const apiKey = await this.apiKeys.create({
      ...input,
      userId,
      prefix: generated.prefix,
      secretHash: generated.hash,
      salt: generated.salt,
      monthlyQuota,
      weeklyQuota,
      burstQuota,
    })

    return { apiKey, plaintext: generated.key }
  }

  async createKeyAsAdmin(actor: RoleHolder, input: AdminCreateApiKeyInput) {
    assertCanWriteKey(actor, input)
    return this.createKeyForUser(input.userId, input)
  }

  async rotateKey(actor: RoleHolder, keyId: string): Promise<GenerateKeyResult> {
    await this.writableKey(actor, keyId)
    const generated = generateApiKey()

    const apiKey = await this.prisma.$transaction(async (tx) => {
      const apiKeys = new ApiKeysRepository(tx)
      const wasActive = await apiKeys.revokeIfActive(keyId)
      const current = await apiKeys.byId(keyId)
      if (!current) return ResourceError.apiKey.notFound()
      if (!wasActive) return ResourceError.apiKey.revoked()

      return apiKeys.create({
        userId: current.userId,
        prefix: generated.prefix,
        secretHash: generated.hash,
        salt: generated.salt,
        name: current.name ?? undefined,
        monthlyQuota: current.monthlyQuota,
        weeklyQuota: current.weeklyQuota,
        burstQuota: current.burstQuota,
        expiresAt: current.expiresAt?.toISOString(),
        isSystemKey: current.isSystemKey,
      })
    })
    clearApiKeyCache()

    return { apiKey, plaintext: generated.key }
  }

  async revokeKey(actor: RoleHolder, keyId: string): Promise<void> {
    await this.writableKey(actor, keyId)
    await this.apiKeys.revoke(keyId)
    clearApiKeyCache()
  }

  async updateQuota(actor: RoleHolder, input: UpdateApiKeyQuotaInput) {
    await this.writableKey(actor, input.id)
    const updated = await this.apiKeys.updateQuotas(input)
    clearApiKeyCache()
    return updated
  }

  async list(input: ListApiKeysInput) {
    return this.apiKeys.list(input)
  }

  async listSystemKeys() {
    return this.apiKeys.listSystemKeys()
  }

  async getOwnUsageSeries(actor: RoleHolder, input: GetApiKeyUsageInput) {
    await this.usableKey(actor, input.id)
    return this.getUsageSeries(input)
  }

  async getUsageSeries(input: GetApiKeyUsageInput) {
    return this.usage.getSeries(input.id, input.period, input.limit)
  }

  async authorize(rawKey: string): Promise<ApiKeyWithUser | null> {
    const parsed = parseApiKey(rawKey)
    if (!parsed) return null

    const apiKey = await this.apiKeys.byPrefix(parsed.prefix)
    if (!apiKey) return null

    if (apiKey.revokedAt) return null
    if (apiKey.expiresAt && apiKey.expiresAt <= new Date()) return null

    const isValid = verifyApiKey(parsed.payload, apiKey.salt, apiKey.secretHash)
    if (!isValid) return null

    return apiKey
  }

  /** Null when the key has no quota of its own. */
  async consumeRequest(apiKey: AuthorizedKey, now = new Date()): Promise<LimitDecision | null> {
    const quotas = getQuotas(apiKey)
    if (quotas.length === 0) {
      await this.apiKeys.markUsage(apiKey.id, now)
      return null
    }

    const exhausted = apiKeyCache.exhaustedQuotas.get(apiKey.id)
    if (exhausted && exhausted.endsAt > now.getTime()) {
      const { endsAt, ...limit } = exhausted
      return { ...limit, isAllowed: false, retryAfterMs: endsAt - now.getTime() }
    }

    const exceeded = await this.takeFromQuotas(apiKey.id, quotas, now)
    const { limit: max, period } = exceeded ?? quotas[0]
    const { start, end } = getUsageWindow(period, now)
    const windowMs = end.getTime() - start.getTime()
    if (!exceeded) return { max, windowMs, isAllowed: true, retryAfterMs: 0 }

    const endsAt = end.getTime()
    apiKeyCache.exhaustedQuotas.set(apiKey.id, { max, windowMs, endsAt })
    return { max, windowMs, isAllowed: false, retryAfterMs: endsAt - now.getTime() }
  }

  /** Returns the quota that has no room left, and then counts nothing. */
  private async takeFromQuotas(
    keyId: string,
    quotas: KeyQuota[],
    now: Date,
  ): Promise<KeyQuota | null> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const usage = new ApiKeyUsageRepository(tx)
        for (const quota of quotas) {
          const hasRoom = await usage.incrementWithinLimit(keyId, quota.period, quota.limit, now)
          if (!hasRoom) throw new QuotaExceededError(quota)
        }
        await new ApiKeysRepository(tx).markUsage(keyId, now)
      })
      return null
    } catch (error) {
      if (error instanceof QuotaExceededError) return error.quota
      throw error
    }
  }

  async getAdminStats() {
    return this.apiKeys.stats()
  }

  async getDeveloperStats(userId: string) {
    return this.apiKeys.stats({ userId })
  }

  private async usableKey(actor: RoleHolder, id: string) {
    const key = await this.apiKeys.byId(id)
    if (!key) return ResourceError.apiKey.notFound()
    assertCanUseKey(actor, key)
    return key
  }

  private async writableKey(actor: RoleHolder, id: string) {
    const key = await this.usableKey(actor, id)
    assertCanWriteKey(actor, key)
    return key
  }
}

export function createApiAccessService(prisma: PrismaClient) {
  return new ApiAccessService(prisma)
}
