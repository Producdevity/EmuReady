import { z } from 'zod'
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

export const HandheldReportSummarySchema = z.object({
  ...ReportSummaryFields,
  deviceId: z.uuid(),
  device: ReportDeviceSchema,
})

export const PcReportSummarySchema = z.object({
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

export const HandheldReportReviewDetailSchema = HandheldReportDetailSchema.extend(ReviewRiskFields)
export const PcReportReviewDetailSchema = PcReportDetailSchema.extend(ReviewRiskFields)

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

export const FeaturedHandheldReportsSchema = z.array(HandheldReportSummarySchema)

export const CatalogStatisticsSchema = z.object({
  listings: z.number().int().min(0),
  pcListings: z.number().int().min(0),
  games: z.number().int().min(0),
  emulators: z.number().int().min(0),
  devices: z.number().int().min(0),
})

export type HandheldReportSummary = z.output<typeof HandheldReportSummarySchema>
export type PcReportSummary = z.output<typeof PcReportSummarySchema>
export type HandheldReportDetail = z.output<typeof HandheldReportDetailSchema>
export type PcReportDetail = z.output<typeof PcReportDetailSchema>

export const PcReportVerificationsSchema = z.array(ReportVerificationSchema)
