import { z } from 'zod'
import { PAGINATION } from '@/data/constants'
import { SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'
import { ApiUsagePeriod } from '@orm'

const quotaValueSchema = z.number().int().positive().max(1_000_000_000)
const quotaSchema = quotaValueSchema.or(z.literal(0)).or(z.null())

export const ApiKeySortFieldSchema = z.enum(['name', 'createdAt', 'lastUsedAt', 'monthlyQuota'])

export const CreateApiKeySchema = z.object({
  name: z.string().describe('Friendly label for the key').trim().min(1).max(100).optional(),
  monthlyQuota: quotaSchema.optional(),
  weeklyQuota: quotaSchema.optional(),
  burstQuota: quotaSchema.optional(),
  expiresAt: z.iso.datetime().optional(),
  userId: z.uuid().optional(),
  isSystemKey: z.boolean().optional(),
})

export const DeveloperCreateApiKeySchema = CreateApiKeySchema.omit({
  userId: true,
  isSystemKey: true,
})

export const AdminCreateApiKeySchema = CreateApiKeySchema.extend({
  userId: z.uuid(),
})

export const RotateApiKeySchema = z.object({
  id: z.uuid(),
})

export const RevokeApiKeySchema = z.object({
  id: z.uuid(),
  reason: z.string().trim().max(200).optional(),
})

export const UpdateApiKeyQuotaSchema = z.object({
  id: z.uuid(),
  monthlyQuota: quotaSchema.optional(),
  weeklyQuota: quotaSchema.optional(),
  burstQuota: quotaSchema.optional(),
  expiresAt: z.iso.datetime().nullable().optional(),
})

const listApiKeysSchema = z.object({
  search: z.string().trim().max(200).optional(),
  userId: z.uuid().optional(),
  includeRevoked: z.boolean().optional(),
  limit: z.number().int().positive().max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
  page: z.number().int().positive().default(1),
  sortField: ApiKeySortFieldSchema.optional(),
  sortDirection: SortDirectionSchema.optional(),
})

export const ListApiKeysSchema = listApiKeysSchema.superRefine(refinePaginationOffset)
export const DeveloperListApiKeysSchema = listApiKeysSchema
  .omit({ userId: true })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const GetApiKeyUsageSchema = z.object({
  id: z.uuid(),
  period: z.enum(ApiUsagePeriod),
  limit: z.number().int().positive().max(90).default(30),
})

export type CreateApiKeyInput = z.infer<typeof CreateApiKeySchema>
export type AdminCreateApiKeyInput = z.infer<typeof AdminCreateApiKeySchema>
export type UpdateApiKeyQuotaInput = z.infer<typeof UpdateApiKeyQuotaSchema>
export type ListApiKeysInput = z.output<typeof ListApiKeysSchema>
export type GetApiKeyUsageInput = z.infer<typeof GetApiKeyUsageSchema>
export type ApiKeySortField = z.infer<typeof ApiKeySortFieldSchema>
