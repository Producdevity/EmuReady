import * as z from 'zod'
import { ReportDeletionSchema } from '@/features/reports/shared/report-deletion.schemas'
import {
  PcHardwareSchema,
  ReportAuthorSchema,
  ReportCountsSchema,
  ReportCustomFieldValueSchema,
  ReportDeviceSchema,
  ReportEmulatorSchema,
  ReportGameSchema,
  ReportPerformanceSchema,
  ReportVerificationSchema,
  ReportViewerStateFields,
  ReportVoteStatsFields,
  ReviewRiskFields,
} from '@/features/reports/shared/report-parts.schemas'
import { PaginationResultSchema } from '@/schemas/pagination'
import { ApprovalStatus, PcOs } from '@orm'

const ReportSummaryFields = {
  id: z.uuid(),
  gameId: z.uuid(),
  emulatorId: z.uuid(),
  performanceId: z.number().int(),
  authorId: z.uuid().nullable(),
  status: z.enum(ApprovalStatus),
  createdAt: z.date(),
  game: ReportGameSchema,
  emulator: ReportEmulatorSchema,
  performance: ReportPerformanceSchema,
  author: ReportAuthorSchema.nullable(),
  developerVerifications: z.array(ReportVerificationSchema),
  _count: ReportCountsSchema,
  ...ReportVoteStatsFields,
  ...ReportViewerStateFields,
}

const ReportDetailFields = {
  notes: z.string().nullable(),
  customFieldValues: z.array(ReportCustomFieldValueSchema),
}

const HandheldReportSummarySchema = z.object({
  ...ReportSummaryFields,
  deviceId: z.uuid(),
  device: ReportDeviceSchema,
})

const PcReportSummarySchema = z.object({
  ...ReportSummaryFields,
  cpuId: z.uuid(),
  gpuId: z.uuid().nullable(),
  memorySize: z.number().int(),
  os: z.enum(PcOs),
  osVersion: z.string(),
  cpu: PcHardwareSchema,
  gpu: PcHardwareSchema.nullable(),
})

export const HandheldReportDetailSchema = HandheldReportSummarySchema.extend(ReportDetailFields)
export const PcReportDetailSchema = PcReportSummarySchema.extend(ReportDetailFields)

const ReviewDetailFields = { ...ReviewRiskFields, deletion: ReportDeletionSchema.nullable() }

export const HandheldReportReviewDetailSchema =
  HandheldReportDetailSchema.extend(ReviewDetailFields)
export const PcReportReviewDetailSchema = PcReportDetailSchema.extend(ReviewDetailFields)

export const HandheldReportsPageSchema = z.object({
  listings: z.array(HandheldReportSummarySchema),
  pagination: PaginationResultSchema,
})

export const PcReportsPageSchema = z.object({
  pcListings: z.array(PcReportSummarySchema),
  pagination: PaginationResultSchema,
})

/** The app keeps list items as report details, so a list page carries the detail fields. */
export const MobileHandheldReportsPageSchema = z.object({
  listings: z.array(HandheldReportDetailSchema),
  pagination: PaginationResultSchema,
})

/** `customFieldValues` is missing when the request turned `includeCustomFieldValues` off. */
export const MobileHandheldReportListSchema = z.object({
  listings: z.array(HandheldReportDetailSchema.partial({ customFieldValues: true })),
  pagination: PaginationResultSchema,
})

export const MobilePcReportListSchema = z.object({
  listings: z.array(
    PcReportDetailSchema.partial({ customFieldValues: true }).extend({
      commentCount: ReportCountsSchema.shape.comments.describe(
        'Use _count.comments instead; installed apps still read this',
      ),
    }),
  ),
  pagination: PaginationResultSchema,
})

const FeaturedReportSchema = z.object({
  id: z.uuid(),
  createdAt: z.date(),
  game: ReportGameSchema,
  emulator: ReportEmulatorSchema,
  performance: ReportPerformanceSchema,
  author: ReportAuthorSchema.pick({ id: true, name: true }).nullable(),
  successRate: ReportVoteStatsFields.successRate,
  upvoteCount: ReportVoteStatsFields.upVotes,
  voteCount: ReportVoteStatsFields.totalVotes,
  _count: ReportCountsSchema,
})

export const FeaturedReportsSchema = z.array(
  z.discriminatedUnion('reportType', [
    FeaturedReportSchema.extend({ reportType: z.literal('handheld'), device: ReportDeviceSchema }),
    FeaturedReportSchema.extend({
      reportType: z.literal('pc'),
      cpu: PcHardwareSchema,
      gpu: PcHardwareSchema.nullable(),
    }),
  ]),
)

export const FeaturedHandheldReportsSchema = z.array(HandheldReportSummarySchema)

export const CatalogStatisticsSchema = z.object({
  listings: z.number().int().min(0),
  pcListings: z.number().int().min(0),
  games: z.number().int().min(0),
  emulators: z.number().int().min(0),
  devices: z.number().int().min(0),
})
