import { z } from 'zod'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'
import { ReportStatus, UserFlagReason } from '@orm'

export const FLAG_TEXT_LIMIT = 1000

export const CreateUserFlagSchema = z
  .object({
    userId: z.uuid(),
    reason: z.enum(UserFlagReason),
    description: z.string().max(FLAG_TEXT_LIMIT).trim().optional(),
  })
  .refine((input) => input.reason !== UserFlagReason.OTHER || Boolean(input.description), {
    path: ['description'],
    error: 'Describe the problem when you choose Other.',
  })

export const UserFlagCreatedSchema = z.object({ id: z.uuid() })
export const UserFlagStatusSchema = UserFlagCreatedSchema.extend({ status: z.enum(ReportStatus) })
export const UpdateUserFlagSchema = UserFlagStatusSchema.extend({
  reviewNotes: z.string().max(FLAG_TEXT_LIMIT).trim().optional(),
})

export const UserFlagQuerySchema = z
  .object({
    search: z.string().trim().optional(),
    status: z.enum(ReportStatus).optional(),
    page: z.number().int().positive().default(1),
    limit: z.number().int().positive().max(100).default(20),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

const NamedUserSchema = z.object({ id: z.uuid(), name: z.string().nullable() })

export const UserFlagPageSchema = z.object({
  flags: z.array(
    UserFlagStatusSchema.extend({
      user: NamedUserSchema,
      reportedBy: NamedUserSchema,
      reason: z.enum(UserFlagReason),
      description: z.string().nullable(),
      reviewedBy: NamedUserSchema.nullable(),
      reviewedAt: z.date().nullable(),
      reviewNotes: z.string().nullable(),
      createdAt: z.date(),
    }),
  ),
  pagination: PaginationResultSchema,
})

export const OpenUserFlagCountSchema = z.number().int().nonnegative()

export type CreateUserFlag = z.output<typeof CreateUserFlagSchema>
export type UpdateUserFlag = z.output<typeof UpdateUserFlagSchema>
export type UserFlagQuery = z.output<typeof UserFlagQuerySchema>
