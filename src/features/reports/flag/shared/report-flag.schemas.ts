import * as z from 'zod'
import {
  ReportGameSchema,
  ReportPerformanceSchema,
} from '@/features/reports/shared/report-parts.schemas'
import { ReportTargetSchema } from '@/features/reports/shared/report.schemas'
import { ListingType, SortDirectionSchema } from '@/schemas/common'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'
import { ApprovalStatus, ReportReason, ReportStatus } from '@orm'

export const FLAG_SORT_FIELDS = ['createdAt', 'updatedAt', 'status', 'reason'] as const

const FlagBodyFields = {
  reason: z.enum(ReportReason),
  description: z.string().max(1000).optional(),
}

export const CreateFlagSchema = ReportTargetSchema.extend(FlagBodyFields)

export const CreateHandheldFlagSchema = z.object({ listingId: z.uuid(), ...FlagBodyFields })

export const CreatePcFlagSchema = z.object({ pcListingId: z.uuid(), ...FlagBodyFields })

export const UpdateFlagStatusSchema = z.object({
  id: z.uuid(),
  status: z.enum(ReportStatus),
  reviewNotes: z.string().max(1000).optional(),
})

export const FlagIdSchema = z.object({ id: z.uuid() })

export const FlagPageQuerySchema = z
  .object({
    search: z.string().optional(),
    status: z.enum(ReportStatus).optional(),
    /** Only flags without a final status. */
    isOpen: z.boolean().optional(),
    reason: z.enum(ReportReason).optional(),
    sortField: z.enum(FLAG_SORT_FIELDS).optional(),
    sortDirection: SortDirectionSchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

export type FlagPageQuery = z.output<typeof FlagPageQuerySchema>

export const FlaggedAuthorSchema = z.object({ userId: z.uuid() })

export const AuthorFlagsQuerySchema = z.object({
  userId: z.uuid(),
  status: z.enum(ReportStatus).optional(),
  page: z.number().int().min(1).default(1),
  limit: z.number().int().min(1).max(50).default(10),
})

export const FlagCreatedSchema = z.object({ id: z.uuid() })

export const FlagStatusChangedSchema = z.object({ id: z.uuid(), status: z.enum(ReportStatus) })

export const FlagDeletedSchema = z.object({ id: z.uuid() })

export const FlagStatsSchema = z.object({
  total: z.number().int().min(0),
  pending: z.number().int().min(0),
  underReview: z.number().int().min(0),
  resolved: z.number().int().min(0),
  dismissed: z.number().int().min(0),
})

const NamedUserSchema = z.object({ id: z.uuid(), name: z.string().nullable() })

const FlagFields = {
  id: z.uuid(),
  reason: z.enum(ReportReason),
  status: z.enum(ReportStatus),
  description: z.string().nullable(),
  reviewNotes: z.string().nullable(),
  reviewedAt: z.date().nullable(),
  createdAt: z.date(),
  reportedBy: NamedUserSchema,
  reviewedBy: NamedUserSchema.nullable(),
}

const FlaggedReportFields = {
  id: z.uuid(),
  game: z.object({ title: z.string() }),
  emulator: z.object({ name: z.string() }),
  author: NamedUserSchema.nullable(),
}

const HardwareNameSchema = z.object({
  modelName: z.string(),
  brand: z.object({ name: z.string() }),
})

export const HandheldFlagSchema = z.object({
  ...FlagFields,
  listing: z.object({ ...FlaggedReportFields, device: HardwareNameSchema }),
})

export const PcFlagSchema = z.object({
  ...FlagFields,
  pcListing: z.object({
    ...FlaggedReportFields,
    cpu: HardwareNameSchema,
    gpu: HardwareNameSchema.nullable(),
  }),
})

/** Only the permission-gated moderation queue carries the reporter's email. */
const ReporterWithEmailSchema = NamedUserSchema.extend({ email: z.string() })

/** What a moderator needs to judge a flag without opening the report. */
const ReviewedReportFields = {
  status: z.enum(ApprovalStatus),
  notes: z.string().nullable(),
  game: ReportGameSchema.pick({ title: true, imageUrl: true, boxartUrl: true, bannerUrl: true }),
  performance: ReportPerformanceSchema,
  _count: z.object({ reports: z.number().int().min(0) }),
}

export const HandheldFlagPageSchema = z.object({
  reports: z.array(HandheldFlagSchema),
  pagination: PaginationResultSchema,
})

export const HandheldModerationFlagPageSchema = z.object({
  reports: z.array(
    HandheldFlagSchema.extend({
      reportedBy: ReporterWithEmailSchema,
      listing: HandheldFlagSchema.shape.listing.extend(ReviewedReportFields),
    }),
  ),
  pagination: PaginationResultSchema,
})

export const PcModerationFlagPageSchema = z.object({
  reports: z.array(
    PcFlagSchema.extend({
      reportedBy: ReporterWithEmailSchema,
      pcListing: PcFlagSchema.shape.pcListing.extend(ReviewedReportFields),
    }),
  ),
  pagination: PaginationResultSchema,
})

export const AuthorFlagStatsSchema = z.object({
  totalReports: z.number().int().min(0),
  reportedListingsCount: z.number().int().min(0),
})

export const AuthorFlagCheckSchema = z.object({
  hasReports: z.boolean(),
  reportCount: z.number().int().min(0),
})

export const AuthorFlagsPageSchema = z.object({
  reports: z.array(
    z.object({
      id: z.uuid(),
      listingType: ListingType,
      listingId: z.uuid(),
      gameTitle: z.string(),
      reason: z.enum(ReportReason),
      description: z.string().nullable(),
      status: z.enum(ReportStatus),
      reportedBy: z.object({ name: z.string().nullable() }),
      reviewedBy: z.object({ name: z.string().nullable() }).nullable(),
      reviewNotes: z.string().nullable(),
      createdAt: z.date(),
    }),
  ),
  pagination: PaginationResultSchema,
})
