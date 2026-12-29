import * as z from 'zod'
import { PAGINATION } from '@/data/constants'
import { SignedInt32Schema, SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'
import { ApprovalStatus, PcOs } from '@orm'

const SHARED_SORT_FIELDS = [
  'game.title',
  'game.system.name',
  'emulator.name',
  'performance.rank',
  'successRate',
  'author.name',
  'createdAt',
] as const

export const HANDHELD_REPORT_SORT_FIELDS = [...SHARED_SORT_FIELDS, 'device'] as const
export const PC_REPORT_SORT_FIELDS = [...SHARED_SORT_FIELDS, 'cpu', 'gpu', 'memorySize'] as const

const SharedQueryFields = {
  systemIds: z.array(z.uuid()).nullish(),
  emulatorIds: z.array(z.uuid()).nullish(),
  performanceIds: z.array(SignedInt32Schema).nullish(),
  searchTerm: z.string().nullish(),
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(PAGINATION.PUBLIC_MAX_LIMIT).default(10),
  sortDirection: SortDirectionSchema.nullish(),
  approvalStatus: z.enum(ApprovalStatus).nullish(),
  myListings: z.boolean().nullish(),
}

export const GetHandheldReportsSchema = z
  .object({
    ...SharedQueryFields,
    deviceIds: z.array(z.uuid()).nullish(),
    socIds: z.array(z.uuid()).nullish(),
    sortField: z.enum(HANDHELD_REPORT_SORT_FIELDS).nullish(),
  })
  .superRefine(refinePaginationOffset)

export const GetPcReportsSchema = z
  .object({
    ...SharedQueryFields,
    cpuIds: z.array(z.uuid()).nullish(),
    gpuIds: z.array(z.uuid()).nullish(),
    osFilter: z.array(z.enum(PcOs)).nullish(),
    memoryMin: SignedInt32Schema.positive().nullish(),
    memoryMax: SignedInt32Schema.positive().nullish(),
    sortField: z.enum(PC_REPORT_SORT_FIELDS).nullish(),
  })
  .superRefine(refinePaginationOffset)
