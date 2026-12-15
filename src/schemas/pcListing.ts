import { z } from 'zod'
import { PAGINATION, CHAR_LIMITS } from '@/data/constants'
import { HumanVerificationTokenSchema } from '@/features/human-verification/shared/schema'
import { JsonValueSchema, SignedInt32Schema, SortDirectionSchema } from '@/schemas/common'
import { CreatePcListingBaseSchema } from '@/schemas/listingCreate'
import { refinePaginationOffset } from '@/schemas/pagination'
import { REVIEW_RISK_FILTERS, ReviewRiskFilterSchema } from '@/schemas/submissionRisk'
import { ApprovalStatus, PcOs, ReportReason, ReportStatus } from '@orm'

export const CreatePcListingSchema = CreatePcListingBaseSchema.extend({
  humanVerificationToken: HumanVerificationTokenSchema.optional(),
})

export const GetPcListingsSchema = z
  .object({
    systemIds: z.array(z.uuid()).optional(),
    cpuIds: z.array(z.uuid()).optional(),
    gpuIds: z.array(z.uuid()).optional(),
    emulatorIds: z.array(z.uuid()).optional(),
    performanceIds: z.array(SignedInt32Schema).optional(),
    osFilter: z.array(z.enum(PcOs)).optional(),
    memoryMin: SignedInt32Schema.positive().optional(),
    memoryMax: SignedInt32Schema.positive().optional(),
    searchTerm: z.string().optional(),
    page: z.number().int().positive().safe().default(1),
    limit: z.number().int().positive().max(PAGINATION.PUBLIC_MAX_LIMIT_PC_LISTINGS).default(10),
    sortField: z
      .enum([
        'game.title',
        'game.system.name',
        'cpu',
        'gpu',
        'emulator.name',
        'performance.rank',
        'successRate',
        'author.name',
        'createdAt',
        'memorySize',
      ])
      .optional(),
    sortDirection: z.enum(['asc', 'desc']).nullable().optional(),
    approvalStatus: z.enum(ApprovalStatus).optional(),
    myListings: z.boolean().optional(),
  })
  .refine((input) => Number.isSafeInteger((input.page - 1) * input.limit), {
    message: 'Pagination offset exceeds the supported range',
    path: ['page'],
  })

export const GetPcListingByIdSchema = z.object({ id: z.uuid() })

export const GetPendingPcListingsSchema = z
  .object({
    search: z.string().optional(),
    page: z.number().int().safe().default(1),
    limit: z.number().int().safe().default(20),
    sortField: z
      .enum([
        'game.title',
        'game.system.name',
        'cpu',
        'gpu',
        'emulator.name',
        'author.name',
        'createdAt',
      ])
      .optional(),
    sortDirection: z.enum(['asc', 'desc']).optional(),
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

export const DeletePcListingSchema = z.object({ id: z.uuid() })

export const GetProcessedPcSchema = z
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
        'cpu',
        'gpu',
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

export const OverridePcApprovalStatusSchema = z.object({
  pcListingId: z.uuid(),
  newStatus: z.enum(ApprovalStatus),
  overrideNotes: z.string().nullable().optional(),
})

export const ResetPcListingToPendingSchema = z.object({
  pcListingId: z.uuid(),
})

export const ApprovePcListingSchema = z.object({
  pcListingId: z.uuid(),
})
export const RejectPcListingSchema = z.object({
  pcListingId: z.uuid(),
  notes: z.string().optional(),
})

export const BulkApprovePcListingsSchema = z.object({
  pcListingIds: z.array(z.uuid()).min(1, 'At least one PC report must be selected'),
})

export const BulkRejectPcListingsSchema = z.object({
  pcListingIds: z.array(z.uuid()).min(1, 'At least one PC report must be selected'),
  notes: z.string().optional(),
})

export const VerifyPcListingAdminSchema = z.object({
  pcListingId: z.uuid(),
  notes: z.string().optional(),
})

export const GetAllPcListingsAdminSchema = z
  .object({
    page: z.number().int().safe().positive().default(1),
    limit: z.number().int().positive().max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    sortField: z
      .enum([
        'game.title',
        'game.system.name',
        'cpu',
        'gpu',
        'emulator.name',
        'performance.rank',
        'author.name',
        'createdAt',
        'status',
        'memorySize',
      ])
      .optional(),
    sortDirection: z.enum(['asc', 'desc']).optional(),
    search: z.string().min(1).optional(),
    statusFilter: z.enum(ApprovalStatus).optional(),
    systemFilter: z.uuid().optional(),
    emulatorFilter: z.uuid().optional(),
    osFilter: z.enum(PcOs).optional(),
  })
  .superRefine(refinePaginationOffset)

export const GetPcListingForAdminEditSchema = z.object({
  id: z.uuid(),
})

export const UpdatePcListingAdminSchema = z.object({
  id: z.uuid(),
  gameId: z.uuid(),
  cpuId: z.uuid(),
  gpuId: z.uuid().optional(), // Optional for integrated graphics
  emulatorId: z.uuid(),
  performanceId: CreatePcListingBaseSchema.shape.performanceId,
  memorySize: z.number().int().positive().min(1).max(256),
  os: z.enum(PcOs),
  osVersion: z.string().min(1),
  notes: z.string().optional(),
  status: z.enum(ApprovalStatus),
  customFieldValues: z
    .array(
      z.object({
        customFieldDefinitionId: z.uuid(),
        value: JsonValueSchema.optional(),
      }),
    )
    .optional(),
})

export const UpdatePcListingUserSchema = z.object({
  id: z.uuid(),
  performanceId: z.coerce.number<number>().pipe(CreatePcListingBaseSchema.shape.performanceId),
  memorySize: z.coerce.number<number>().int().positive().min(1).max(256),
  os: z.enum(PcOs),
  osVersion: z.string().min(1),
  notes: z.string().max(5000).nullable().optional(),
  customFieldValues: z
    .array(
      z.object({
        customFieldDefinitionId: z.uuid(),
        value: JsonValueSchema.optional(),
      }),
    )
    .optional(),
})

export const CreatePcPresetSchema = z.object({
  name: z.string().min(1).max(50),
  cpuId: z.uuid(),
  gpuId: z.uuid().optional(), // Optional for integrated graphics
  memorySize: z.number().int().positive().min(1).max(256),
  os: z.enum(PcOs),
  osVersion: z.string().min(1),
})

export const UpdatePcPresetSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(50),
  cpuId: z.uuid(),
  gpuId: z.uuid().optional(), // Optional for integrated graphics
  memorySize: z.number().int().positive().min(1).max(256),
  os: z.enum(PcOs),
  osVersion: z.string().min(1),
})

export const DeletePcPresetSchema = z.object({ id: z.uuid() })

export const GetPcPresetsSchema = z.object({
  userId: z.uuid().optional(), // For admin access
})

export const VotePcListingSchema = z.object({
  pcListingId: z.uuid(),
  value: z.boolean(), // true = upvote, false = downvote
})

export const GetPcListingUserVoteSchema = z.object({
  pcListingId: z.uuid(),
})

export const GetPcListingCommentsSchema = z.object({
  pcListingId: z.uuid(),
  sortBy: z.enum(['newest', 'oldest', 'score']).default('newest'),
  limit: z.number().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.LARGE_BATCH_SIZE),
  offset: z.number().min(0).default(0),
})

export const CreatePcListingCommentSchema = z.object({
  pcListingId: z.uuid(),
  content: z.string().min(1).max(CHAR_LIMITS.COMMENT),
  parentId: z.uuid().optional(),
  humanVerificationToken: HumanVerificationTokenSchema.optional(),
})

export const UpdatePcListingCommentSchema = z.object({
  commentId: z.uuid(),
  content: z.string().min(1).max(CHAR_LIMITS.COMMENT),
})

export const DeletePcListingCommentSchema = z.object({
  commentId: z.uuid(),
})

export const VotePcListingCommentSchema = z.object({
  commentId: z.uuid(),
  value: z.boolean(), // true = upvote, false = downvote
})

export const PinPcListingCommentSchema = z.object({
  pcListingId: z.uuid(),
  commentId: z.uuid(),
  replaceExisting: z.boolean().default(false),
})

export const UnpinPcListingCommentSchema = z.object({
  pcListingId: z.uuid(),
})

export const PcListingReportSortField = z.enum(['createdAt', 'updatedAt', 'status', 'reason'])

export const CreatePcListingReportSchema = z.object({
  pcListingId: z.uuid(),
  reason: z.enum(ReportReason),
  description: z.string().max(1000).optional(),
})

export const UpdatePcListingReportSchema = z.object({
  id: z.uuid(),
  status: z.enum(ReportStatus),
  reviewNotes: z.string().max(1000).optional(),
})

export const GetPcListingReportsSchema = z
  .object({
    search: z.string().optional(),
    status: z.enum(ReportStatus).optional(),
    reason: z.enum(ReportReason).optional(),
    sortField: PcListingReportSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
    page: z.coerce.number().int().safe().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .superRefine(refinePaginationOffset)
  .optional()

export const RemovePcListingVerificationSchema = z.object({
  verificationId: z.uuid(),
})

export const GetPcListingVerificationsSchema = z.object({
  pcListingId: z.uuid(),
})

export const GetPcListingForUserEditSchema = z.object({
  id: z.uuid(),
})
