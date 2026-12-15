import { z } from 'zod'
import { PAGINATION } from '@/data/constants'
import { HumanVerificationTokenSchema } from '@/features/human-verification/shared/schema'
import { JsonValueSchema, ListingType, SignedInt32Schema } from '@/schemas/common'
import { CreateListingBaseSchema } from '@/schemas/listingCreate'
import { refinePaginationOffset } from '@/schemas/pagination'
import { REVIEW_RISK_FILTERS, ReviewRiskFilterSchema } from '@/schemas/submissionRisk'
import { ApprovalStatus } from '@orm'

export const CreateListingSchema = CreateListingBaseSchema.extend({
  humanVerificationToken: HumanVerificationTokenSchema.optional(),
})

export const GetListingsSchema = z
  .object({
    systemIds: z.array(z.uuid()).nullable().optional(),
    deviceIds: z.array(z.uuid()).nullable().optional(),
    socIds: z.array(z.uuid()).nullable().optional(),
    emulatorIds: z.array(z.uuid()).nullable().optional(),
    performanceIds: z.array(SignedInt32Schema).nullable().optional(),
    searchTerm: z.string().nullable().optional(),
    page: z.number().int().positive().safe().default(1),
    limit: z.number().int().positive().max(PAGINATION.PUBLIC_MAX_LIMIT_LISTINGS).default(10),
    sortField: z
      .enum([
        'game.title',
        'game.system.name',
        'device',
        'emulator.name',
        'performance.rank',
        'successRate',
        'author.name',
        'createdAt',
      ])
      .nullable()
      .optional(),
    sortDirection: z.enum(['asc', 'desc']).nullable().optional(),
    approvalStatus: z.enum(ApprovalStatus).nullable().optional(),
    myListings: z.boolean().nullable().optional(),
  })
  .refine((input) => Number.isSafeInteger((input.page - 1) * input.limit), {
    message: 'Pagination offset exceeds the supported range',
    path: ['page'],
  })

export const GetListingByIdSchema = z.object({ id: z.uuid() })

export const GetListingModeratorInfoSchema = z.object({
  id: z.uuid(),
  type: ListingType,
})

export const GetPendingListingsSchema = z
  .object({
    search: z.string().nullable().optional(),
    page: z.number().int().safe().default(1),
    limit: z.number().int().safe().default(PAGINATION.DEFAULT_LIMIT),
    sortField: z
      .enum([
        'game.title',
        'game.system.name',
        'device',
        'emulator.name',
        'author.name',
        'createdAt',
      ])
      .nullable()
      .optional(),
    sortDirection: z.enum(['asc', 'desc']).nullable().optional(),
    riskFilter: ReviewRiskFilterSchema.default(REVIEW_RISK_FILTERS.ALL),
  })
  .superRefine((input, context) =>
    refinePaginationOffset(
      input.riskFilter === REVIEW_RISK_FILTERS.RISKY
        ? { offset: (input.page - 1) * input.limit }
        : input,
      context,
      ['page'],
    ),
  )
  .optional()

export const DeleteListingSchema = z.object({ id: z.uuid() })

export const GetProcessedSchema = z
  .object({
    page: z.number().int().safe().default(1),
    limit: z.number().int().safe().default(10),
    filterStatus: z.enum(ApprovalStatus).nullable().optional(),
    search: z.string().nullable().optional(),
    sortField: z
      .enum([
        'processedAt',
        'createdAt',
        'status',
        'game.title',
        'game.system.name',
        'device',
        'emulator.name',
        'author.name',
      ])
      .nullable()
      .optional(),
    sortDirection: z.enum(['asc', 'desc']).nullable().optional(),
  })
  .superRefine((input, context) =>
    refinePaginationOffset({ offset: (input.page - 1) * input.limit }, context, ['page']),
  )

export const OverrideApprovalStatusSchema = z.object({
  listingId: z.uuid(),
  newStatus: z.enum(ApprovalStatus),
  overrideNotes: z.string().nullable().optional(),
})

export const CreateVoteSchema = z.object({
  listingId: z.uuid(),
  value: z.boolean(),
})

export const CreateVoteComment = z.object({
  commentId: z.uuid(),
  value: z.boolean(), // true = upvote, false = downvote
})
export const CreateCommentSchema = z.object({
  listingId: z.uuid(),
  content: z.string().min(1).max(1000),
  parentId: z.uuid().nullable().optional(),
  humanVerificationToken: HumanVerificationTokenSchema.optional(),
})

export const EditCommentSchema = z.object({
  commentId: z.uuid(),
  content: z.string().min(1).max(1000),
})

export const GetSortedCommentsSchema = z.object({
  listingId: z.uuid(),
  sortBy: z.enum(['newest', 'oldest', 'popular']).default('newest'),
})

export const DeleteCommentSchema = z.object({ commentId: z.uuid() })

export const PinCommentSchema = z.object({
  listingId: z.uuid(),
  commentId: z.uuid(),
  replaceExisting: z.boolean().default(false),
})

export const UnpinCommentSchema = z.object({
  listingId: z.uuid(),
})

export const ResetListingToPendingSchema = z.object({ listingId: z.uuid() })

export const ApproveListingSchema = z.object({ listingId: z.uuid() })
export const RejectListingSchema = z.object({
  listingId: z.uuid(),
  notes: z.string().nullable().optional(),
})

export const BulkApproveListingsSchema = z.object({
  listingIds: z.array(z.uuid()).min(1, 'At least one report must be selected'),
})

export const BulkRejectListingsSchema = z.object({
  listingIds: z.array(z.uuid()).min(1, 'At least one report must be selected'),
  notes: z.string().nullable().optional(),
})

export const VerifyListingSchema = z.object({
  listingId: z.uuid(),
  notes: z.string().nullable().optional(),
})

export const UnverifyListingSchema = z.object({
  listingId: z.uuid(),
  notes: z.string().nullable().optional(),
})

export const GetAllListingsAdminSchema = z
  .object({
    page: z.number().int().safe().positive().default(1),
    limit: z.number().int().positive().max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    sortField: z
      .enum([
        'game.title',
        'game.system.name',
        'device',
        'emulator.name',
        'performance.rank',
        'author.name',
        'createdAt',
        'status',
      ])
      .nullable()
      .optional(),
    sortDirection: z.enum(['asc', 'desc']).nullable().optional(),
    search: z.string().min(1).nullable().optional(),
    statusFilter: z.enum(ApprovalStatus).nullable().optional(),
    systemFilter: z.uuid().nullable().optional(),
    emulatorFilter: z.uuid().nullable().optional(),
  })
  .superRefine(refinePaginationOffset)

export const GetListingForEditSchema = z.object({
  id: z.uuid(),
})

export const UpdateListingAdminSchema = z.object({
  id: z.uuid(),
  gameId: z.uuid(),
  deviceId: z.uuid(),
  emulatorId: z.uuid(),
  performanceId: CreateListingBaseSchema.shape.performanceId,
  notes: z.string().nullable().optional(),
  status: z.enum(ApprovalStatus),
  customFieldValues: z
    .array(
      z.object({
        customFieldDefinitionId: z.uuid(),
        value: JsonValueSchema,
      }),
    )
    .nullable()
    .optional(),
})

export const UpdateListingUserSchema = z.object({
  id: z.uuid(),
  performanceId: CreateListingBaseSchema.shape.performanceId,
  notes: z.string().max(5000).nullable().optional(),
  customFieldValues: z
    .array(
      z.object({
        customFieldDefinitionId: z.uuid(),
        value: JsonValueSchema.optional(),
      }),
    )
    .nullable()
    .optional(),
})

export const GetListingForUserEditSchema = z.object({
  id: z.uuid(),
})
