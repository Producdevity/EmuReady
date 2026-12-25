import * as z from 'zod'
import {
  PcHardwareSchema,
  ReportAuthorSchema,
  ReportDeviceSchema,
  ReportEmulatorSchema,
  ReportGameSchema,
  ReportPerformanceSchema,
  ReportVerificationSchema,
  ReportViewerStateFields,
} from '@/features/reports/shared/report-parts.schemas'
import { PaginationResultSchema } from '@/schemas/pagination'
import { PcOs } from '@orm'

const ReportRowFields = {
  id: z.uuid(),
  createdAt: z.date(),
  game: ReportGameSchema,
  emulator: ReportEmulatorSchema,
  emulatorVersion: z.string().nullable(),
  performance: ReportPerformanceSchema,
  author: ReportAuthorSchema.nullable(),
  developerVerifications: z.array(ReportVerificationSchema),
  upVotes: z.number().int().min(0),
  totalVotes: z.number().int().min(0),
  _count: z.object({ comments: z.number().int().min(0) }),
  ...ReportViewerStateFields,
}

const HandheldRowSchema = z.object({ ...ReportRowFields, device: ReportDeviceSchema })
export type HandheldRow = z.output<typeof HandheldRowSchema>

const PcRowSchema = z.object({
  ...ReportRowFields,
  cpu: PcHardwareSchema,
  gpu: PcHardwareSchema.nullable(),
  memorySize: z.number().int(),
  os: z.enum(PcOs),
  osVersion: z.string(),
})
export type PcRow = z.output<typeof PcRowSchema>

export const BrowseReportsSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('handheld'),
    reports: z.array(HandheldRowSchema),
    pagination: PaginationResultSchema,
  }),
  z.object({
    type: z.literal('pc'),
    reports: z.array(PcRowSchema),
    pagination: PaginationResultSchema,
  }),
])
