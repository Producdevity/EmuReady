import type {
  CreateCpuSchema,
  DeleteCpuSchema,
  GetCpuOptionsSchema,
  GetCpusByIdsSchema,
  GetCpusSchema,
  CpuDetailSchema,
  CpuListResponseSchema,
  CpuOptionsResponseSchema,
  CpuStatsSchema,
  CpuSummarySchema,
  CpuSortFieldSchema,
  CpusByIdsResponseSchema,
  MobileGetCpusSchema,
  MobileCpuListItemSchema,
  MobileCpuListResponseSchema,
  MobilePcListingCpusSchema,
  MobilePcListingCpuResponseSchema,
  UpdateCpuSchema,
} from './cpu.schemas'
import type { z } from 'zod'

export type CpuSortField = z.output<typeof CpuSortFieldSchema>
export type GetCpusInput = z.output<typeof GetCpusSchema>
export type GetCpuOptionsInput = z.output<typeof GetCpuOptionsSchema>
export type MobileGetCpusInput = z.output<typeof MobileGetCpusSchema>
export type MobilePcListingCpusInput = z.output<typeof MobilePcListingCpusSchema>
export type CreateCpuInput = z.output<typeof CreateCpuSchema>
export type UpdateCpuInput = z.output<typeof UpdateCpuSchema>
export type DeleteCpuInput = z.output<typeof DeleteCpuSchema>
export type GetCpusByIdsInput = z.output<typeof GetCpusByIdsSchema>
export type CpuSummary = z.output<typeof CpuSummarySchema>
export type CpuDetail = z.output<typeof CpuDetailSchema>
export type CpuListResponse = z.output<typeof CpuListResponseSchema>
export type CpuOptionsResponse = z.output<typeof CpuOptionsResponseSchema>
export type CpusByIdsResponse = z.output<typeof CpusByIdsResponseSchema>
export type CpuStats = z.output<typeof CpuStatsSchema>
export type MobileCpuListItem = z.output<typeof MobileCpuListItemSchema>
export type MobileCpuListResponse = z.output<typeof MobileCpuListResponseSchema>
export type MobilePcListingCpuResponse = z.output<typeof MobilePcListingCpuResponseSchema>
