import * as z from 'zod'
import { ReportCursorPageFields } from '@/features/reports/shared/report-cursor.schemas'
import {
  PcHardwareSchema,
  ReportDeviceSchema,
  ReportEmulatorSchema,
  ReportGameSchema,
  ReportPerformanceSchema,
  ReportVoteStatsFields,
} from '@/features/reports/shared/report-parts.schemas'
import { JsonValueSchema, ListingType, SortDirectionSchema } from '@/schemas/common'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'
import { ApprovalStatus, CustomFieldType, PcOs, Prisma } from '@orm'

export const GetReportHistorySchema = z
  .object({
    kind: ListingType.default('handheld'),
    page: z.number().int().positive().default(1),
    limit: z.number().int().min(1).max(50).default(20),
    search: z.string().trim().max(100).default(''),
    status: z.enum(ApprovalStatus).optional(),
  })
  .superRefine(refinePaginationOffset)

export const ReportHistoryOutputSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      status: z.enum(ApprovalStatus),
      createdAt: z.date(),
      game: ReportGameSchema,
      emulatorName: z.string(),
      hardwareLabel: z.string(),
      performance: ReportPerformanceSchema,
      /** What the author was told when the report was rejected. */
      rejectionReason: z.string().nullable(),
    }),
  ),
  pagination: PaginationResultSchema,
})

export const ReportHistoryCountsOutputSchema = z.record(
  ListingType,
  z.object({
    total: z.number().int(),
    byStatus: z.record(z.enum(ApprovalStatus), z.number().int()),
  }),
)

const LastReportFields = {
  createdAt: z.date(),
  emulator: ReportEmulatorSchema.extend({
    systems: z.array(z.object({ id: z.uuid(), name: z.string() })),
  }),
  customFieldValues: z.array(
    z.object({
      value: JsonValueSchema,
      customFieldDefinition: z.object({ id: z.uuid(), type: z.enum(CustomFieldType) }),
    }),
  ),
}

const PcSpecsFields = {
  cpu: PcHardwareSchema,
  gpu: PcHardwareSchema.nullable(),
  os: z.enum(PcOs),
  osVersion: z.string(),
  memorySize: z.number().int(),
}

/** What a new report can start from: the newest report of each kind. */
export const LastReportsOutputSchema = z.object({
  handheld: z.object({ ...LastReportFields, device: ReportDeviceSchema }).nullable(),
  pc: z.object({ ...LastReportFields, ...PcSpecsFields }).nullable(),
})

export const GetOwnReportsSchema = z
  .object({
    ...ReportCursorPageFields,
    status: z.enum(ApprovalStatus).optional(),
    sortDirection: SortDirectionSchema.default(Prisma.SortOrder.desc).describe(
      'Newest first (desc) or oldest first (asc)',
    ),
  })
  .prefault({})

const OwnReportFields = {
  id: z.uuid(),
  status: z.enum(ApprovalStatus),
  createdAt: z.date(),
  game: ReportGameSchema,
  emulator: ReportEmulatorSchema,
  performance: ReportPerformanceSchema,
  upVotes: ReportVoteStatsFields.upVotes,
  downVotes: ReportVoteStatsFields.downVotes,
}

const OwnReportsPageFields = {
  nextCursor: z.string().nullable(),
  total: z.number().int().min(0).describe('Reports on all pages together'),
}

export const OwnHandheldReportsPageSchema = z.object({
  ...OwnReportsPageFields,
  items: z.array(z.object({ ...OwnReportFields, device: ReportDeviceSchema })),
})

export const OwnPcReportsPageSchema = z.object({
  ...OwnReportsPageFields,
  items: z.array(
    z.object({
      ...OwnReportFields,
      ...PcSpecsFields,
    }),
  ),
})
