import { z } from 'zod'
import { AuthorRiskProfileSchema } from '@/schemas/authorRisk'
import { JsonValueSchema, PublicAuthorSchema } from '@/schemas/common'
import { SubmissionRiskProfileSchema } from '@/schemas/submissionRisk'
import { CustomFieldType, type Prisma } from '@orm'

/** JSON typed as Prisma reads it, for forms typed against custom field definitions. */
export const StoredJsonSchema = z.custom<Prisma.JsonValue>(
  (value) => JsonValueSchema.safeParse(value).success,
)

const NamedSchema = z.object({ id: z.uuid(), name: z.string() })

export const ReportGameSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  imageUrl: z.string().nullable(),
  boxartUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  system: z.object({ id: z.uuid(), name: z.string(), key: z.string().nullable() }),
})

export const ReportEmulatorSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  logo: z.string().nullable(),
})

export const ReportPerformanceSchema = z.object({
  id: z.number().int(),
  label: z.string(),
  rank: z.number().int(),
  description: z.string().nullable(),
})

export const ActiveUserBanSchema = z.object({
  id: z.uuid(),
  reason: z.string(),
  bannedAt: z.date(),
  expiresAt: z.date().nullable(),
})

/** `userBans` is only selected for moderators. */
export const ReportAuthorSchema = PublicAuthorSchema.extend({
  userBans: z.array(ActiveUserBanSchema).optional(),
})

export const ReportDeviceSchema = z.object({
  id: z.uuid(),
  modelName: z.string(),
  brand: NamedSchema,
  soc: NamedSchema.nullable(),
})

export const PcHardwareSchema = z.object({
  id: z.uuid(),
  modelName: z.string(),
  brand: NamedSchema,
})

export const ReportVerificationSchema = z.object({
  id: z.uuid(),
  verifiedAt: z.date(),
  developer: z.object({ id: z.uuid(), name: z.string().nullable() }),
})

export const ReportCustomFieldValueSchema = z.object({
  id: z.uuid(),
  value: JsonValueSchema,
  customFieldDefinition: z.object({
    id: z.uuid(),
    name: z.string(),
    label: z.string(),
    type: z.enum(CustomFieldType),
    options: JsonValueSchema,
    defaultValue: JsonValueSchema,
    rangeUnit: z.string().nullable(),
    rangeDecimals: z.number().int().nullable(),
    categoryId: z.uuid().nullable(),
    categoryOrder: z.number().int(),
    displayOrder: z.number().int(),
    category: z
      .object({ id: z.uuid(), name: z.string(), displayOrder: z.number().int() })
      .nullable(),
  }),
})

export const ReportVoteStatsFields = {
  upVotes: z.number().int().min(0),
  downVotes: z.number().int().min(0),
  totalVotes: z.number().int().min(0),
  successRate: z.number(),
}

export const ReportViewerStateFields = {
  userVote: z.boolean().nullable(),
  isVerifiedDeveloper: z.boolean(),
}

/** Null unless the viewer may review reports. */
export const ReviewRiskFields = {
  authorRiskProfile: AuthorRiskProfileSchema.nullable(),
  submissionRiskProfile: SubmissionRiskProfileSchema.nullable(),
}

export const ReportCountsSchema = z.object({
  votes: z.number().int().min(0),
  comments: z.number().int().min(0),
})
