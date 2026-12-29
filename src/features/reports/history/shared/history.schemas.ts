import { z } from 'zod'
import { ReportCursorPageFields } from '@/features/reports/shared/report-cursor.schemas'
import {
  PcHardwareSchema,
  ReportDeviceSchema,
  ReportEmulatorSchema,
  ReportGameSchema,
  ReportPerformanceSchema,
  ReportVoteStatsFields,
} from '@/features/reports/shared/report-parts.schemas'
import { ListingType, SortDirectionSchema } from '@/schemas/common'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'
import { ApprovalStatus, PcOs, Prisma } from '@orm'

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
      title: z.string(),
      systemName: z.string(),
      emulatorName: z.string(),
      hardwareLabel: z.string(),
      status: z.enum(ApprovalStatus),
      createdAt: z.date(),
    }),
  ),
  pagination: PaginationResultSchema,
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
      cpu: PcHardwareSchema,
      gpu: PcHardwareSchema.nullable(),
      os: z.enum(PcOs),
      osVersion: z.string(),
      memorySize: z.number().int(),
    }),
  ),
})
