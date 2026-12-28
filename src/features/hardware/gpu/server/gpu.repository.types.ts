import type {
  GpuDetailRecord,
  GpuMobileListRecord,
  GpuMobilePcListingRecord,
  GpuSummaryRecord,
} from './persistence/gpu.prisma'
import type { UpdateGpuInput } from '@/features/hardware/gpu/shared/gpu.types'
import type { PaginationResult } from '@/schemas/pagination'

export type {
  GpuDeleteGuardRecord,
  GpuDetailRecord,
  GpuModelNameConflictRecord,
  GpuSummaryRecord,
} from './persistence/gpu.prisma'

export type GpuListResult = {
  gpus: GpuDetailRecord[]
  pagination: PaginationResult
}

export type GpuOptionsResult = {
  gpus: GpuSummaryRecord[]
  hasMore: boolean
}

export type GpuMobileListResult = {
  gpus: GpuMobileListRecord[]
  pagination: PaginationResult
}

export type GpuMobilePcListingResult = {
  gpus: GpuMobilePcListingRecord[]
}

export type UpdateGpuData = Omit<UpdateGpuInput, 'id'>

export type GpuModelNameConflictInput = {
  brandId: string
  modelName: string
  excludeId?: string
}
