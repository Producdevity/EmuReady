import { API_KEY_LIMITS } from '@/data/constants'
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
} from '@/server/repositories/api-keys.repository'
import { roleIncludesRole } from '@/utils/permission-system'
import { type PrismaClient, ApiUsagePeriod, Role } from '@orm/client'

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

    return { apiKey, plaintext: generated.key }
  }

  async revokeKey(actor: RoleHolder, keyId: string): Promise<void> {
    await this.writableKey(actor, keyId)
    await this.apiKeys.revoke(keyId)
  }

  async updateQuota(input: UpdateApiKeyQuotaInput) {
    return this.apiKeys.updateQuotas(input)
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
    const series = await this.usage.getSeries(input.id, input.period, input.limit)

    const oldestWindow = series.at(-1)
    if (oldestWindow) {
      await this.usage.resetOlderThan(input.id, input.period, oldestWindow.windowStart)
    }

    return series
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

  async consumeRequest(apiKey: ApiKeyWithUser, now = new Date()): Promise<void> {
    if (apiKey.isSystemKey) {
      await this.apiKeys.markUsage(apiKey.id, now)
      return
    }

    await this.prisma.$transaction(async (tx) => {
      const usageRepo = new ApiKeyUsageRepository(tx)
      const keyRepo = new ApiKeysRepository(tx)

      await usageRepo.incrementWithinLimit(apiKey.id, ApiUsagePeriod.MINUTE, apiKey.burstQuota, now)
      await usageRepo.incrementWithinLimit(apiKey.id, ApiUsagePeriod.WEEK, apiKey.weeklyQuota, now)
      await usageRepo.incrementWithinLimit(
        apiKey.id,
        ApiUsagePeriod.MONTH,
        apiKey.monthlyQuota,
        now,
      )

      await keyRepo.markUsage(apiKey.id, now)
    })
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
