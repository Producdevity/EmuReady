import * as z from 'zod'
import { ReportDeletionSchema } from '@/features/reports/shared/report-deletion.schemas'
import {
  PcHardwareSchema,
  ReportCustomFieldValueSchema,
  ReportDeviceSchema,
  ReportEmulatorSchema,
  ReportGameSchema,
  ReportPerformanceSchema,
  ReviewRiskFields,
} from '@/features/reports/shared/report-parts.schemas'
import { JsonValueSchema, PublicAuthorSchema } from '@/schemas/common'
import { PaginationResultSchema } from '@/schemas/pagination'
import { ApprovalStatus, CustomFieldType, PcOs } from '@orm'

const NamedUserSchema = z.object({ id: z.uuid(), name: z.string().nullable() })

const ReviewListFields = {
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
  author: PublicAuthorSchema.nullable(),
}

const HandheldHardwareFields = { deviceId: z.uuid(), device: ReportDeviceSchema }

const PcHardwareFields = {
  cpuId: z.uuid(),
  gpuId: z.uuid().nullable(),
  memorySize: z.number().int(),
  os: z.enum(PcOs),
  osVersion: z.string(),
  cpu: PcHardwareSchema,
  gpu: PcHardwareSchema.nullable(),
}

const PendingFields = {
  ...ReviewListFields,
  ...ReviewRiskFields,
  notes: z.string().nullable(),
  customFieldValues: z.array(ReportCustomFieldValueSchema),
}

export const PendingHandheldReportsPageSchema = z.object({
  listings: z.array(z.object({ ...PendingFields, ...HandheldHardwareFields })),
  pagination: PaginationResultSchema,
})

export const PendingPcReportsPageSchema = z.object({
  pcListings: z.array(z.object({ ...PendingFields, ...PcHardwareFields })),
  pagination: PaginationResultSchema,
})

const ProcessedFields = {
  ...ReviewListFields,
  processedAt: z.date().nullable(),
  processedNotes: z.string().nullable(),
  processedByUser: NamedUserSchema.nullable(),
}

export const ProcessedHandheldReportsPageSchema = z.object({
  listings: z.array(z.object({ ...ProcessedFields, ...HandheldHardwareFields })),
  pagination: PaginationResultSchema,
})

export const ProcessedPcReportsPageSchema = z.object({
  pcListings: z.array(z.object({ ...ProcessedFields, ...PcHardwareFields })),
  pagination: PaginationResultSchema,
})

const AdminListFields = { ...ReviewListFields, deletion: ReportDeletionSchema.nullable() }

export const AdminHandheldReportsPageSchema = z.object({
  listings: z.array(z.object({ ...AdminListFields, ...HandheldHardwareFields })),
  pagination: PaginationResultSchema,
})

export const AdminPcReportsPageSchema = z.object({
  pcListings: z.array(z.object({ ...AdminListFields, ...PcHardwareFields })),
  pagination: PaginationResultSchema,
})

const AdminEditFields = {
  id: z.uuid(),
  gameId: z.uuid(),
  emulatorId: z.uuid(),
  performanceId: z.number().int(),
  authorId: z.uuid().nullable(),
  notes: z.string().nullable(),
  status: z.enum(ApprovalStatus),
  createdAt: z.date(),
  author: PublicAuthorSchema.nullable(),
  game: z.object({
    id: z.uuid(),
    title: z.string(),
    status: z.enum(ApprovalStatus),
    imageUrl: z.string().nullable(),
    boxartUrl: z.string().nullable(),
    system: z.object({ id: z.uuid(), name: z.string() }),
  }),
  emulator: z.object({ id: z.uuid(), name: z.string() }),
  customFieldValues: z.array(
    z.object({
      id: z.uuid(),
      value: JsonValueSchema,
      customFieldDefinition: z.object({
        id: z.uuid(),
        name: z.string(),
        label: z.string(),
        type: z.enum(CustomFieldType),
      }),
    }),
  ),
}

export const AdminHandheldReportEditSchema = z.object({
  ...AdminEditFields,
  deviceId: z.uuid(),
  device: z.object({
    id: z.uuid(),
    modelName: z.string(),
    brand: z.object({ id: z.uuid(), name: z.string() }),
    soc: z.object({ id: z.uuid(), name: z.string(), manufacturer: z.string() }).nullable(),
  }),
})

export const AdminPcReportEditSchema = z.object({ ...AdminEditFields, ...PcHardwareFields })

export const ModeratorInfoSchema = z.object({
  approval: z.object({
    status: z.enum(ApprovalStatus),
    processedAt: z.date().nullable(),
    processedNotes: z.string().nullable(),
    processedBy: NamedUserSchema.nullable(),
  }),
  votes: z.array(
    z.object({
      id: z.uuid(),
      value: z.boolean(),
      createdAt: z.date(),
      nullifiedAt: z.date().nullable(),
      user: z.object({ id: z.uuid(), name: z.string().nullable(), trustScore: z.number().int() }),
    }),
  ),
  voteCounts: z.object({
    up: z.number().int().min(0),
    down: z.number().int().min(0),
    nullified: z.number().int().min(0),
  }),
})

export const ReportStatsSchema = z.object({
  pending: z.number().int().min(0),
  approved: z.number().int().min(0),
  rejected: z.number().int().min(0),
  total: z.number().int().min(0),
})

export const AutoRejectPreviewSchema = z.object({
  eligibleCount: z.number().int().min(0),
  reviewRiskQueueCount: z.number().int().min(0),
})

export const AutoRejectResultSchema = z.object({
  success: z.literal(true),
  rejectedCount: z.number().int().min(0),
  skippedCount: z.number().int().min(0),
  message: z.string(),
})
