import * as z from 'zod'
import { PAGINATION } from '@/data/constants'
import { SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'
import { REVIEW_RISK_FILTERS, ReviewRiskFilterSchema } from '@/schemas/submissionRisk'
import { ApprovalStatus, PcOs } from '@orm'

export const SHARED_SORT_FIELDS = [
  'game.title',
  'game.system.name',
  'emulator.name',
  'author.name',
  'createdAt',
] as const
const PROCESSED_SORT_FIELDS = [...SHARED_SORT_FIELDS, 'processedAt', 'status'] as const
export const ProcessedHandheldReportSortField = z.enum([...PROCESSED_SORT_FIELDS, 'device'])
export type ProcessedHandheldReportSortField = z.output<typeof ProcessedHandheldReportSortField>
export const ProcessedPcReportSortField = z.enum([...PROCESSED_SORT_FIELDS, 'cpu', 'gpu'])
export type ProcessedPcReportSortField = z.output<typeof ProcessedPcReportSortField>
export const ADMIN_LIST_SORT_FIELDS = [
  ...SHARED_SORT_FIELDS,
  'performance.rank',
  'deletedAt',
  'status',
] as const

const PendingFields = {
  search: z.string().nullish(),
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().default(PAGINATION.DEFAULT_LIMIT),
  sortDirection: SortDirectionSchema.nullish(),
  riskFilter: ReviewRiskFilterSchema.default(REVIEW_RISK_FILTERS.ALL),
}

export const GetPendingHandheldReportsSchema = z
  .object({ ...PendingFields, sortField: z.enum([...SHARED_SORT_FIELDS, 'device']).nullish() })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const GetPendingPcReportsSchema = z
  .object({ ...PendingFields, sortField: z.enum([...SHARED_SORT_FIELDS, 'cpu', 'gpu']).nullish() })
  .superRefine(refinePaginationOffset)
  .prefault({})

const ProcessedFields = {
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().default(PAGINATION.PUBLIC_DEFAULT_LIMIT),
  filterStatus: z.enum(ApprovalStatus).nullish(),
  search: z.string().nullish(),
  sortDirection: SortDirectionSchema.nullish(),
}

export const GetProcessedHandheldReportsSchema = z
  .object({ ...ProcessedFields, sortField: ProcessedHandheldReportSortField.nullish() })
  .superRefine(refinePaginationOffset)

export const GetProcessedPcReportsSchema = z
  .object({
    ...ProcessedFields,
    sortField: ProcessedPcReportSortField.nullish(),
  })
  .superRefine(refinePaginationOffset)

const AdminListFields = {
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
  sortDirection: SortDirectionSchema.nullish(),
  search: z.string().min(1).nullish(),
  statusFilter: z.enum(ApprovalStatus).nullish(),
  deletedOnly: z.boolean().default(false),
  systemFilter: z.uuid().nullish(),
  emulatorFilter: z.uuid().nullish(),
}

export const GetAdminHandheldReportsSchema = z
  .object({
    ...AdminListFields,
    sortField: z.enum([...ADMIN_LIST_SORT_FIELDS, 'device']).nullish(),
  })
  .superRefine(refinePaginationOffset)

export const GetAdminPcReportsSchema = z
  .object({
    ...AdminListFields,
    osFilter: z.enum(PcOs).nullish(),
    sortField: z.enum([...ADMIN_LIST_SORT_FIELDS, 'cpu', 'gpu', 'memorySize']).nullish(),
  })
  .superRefine(refinePaginationOffset)
