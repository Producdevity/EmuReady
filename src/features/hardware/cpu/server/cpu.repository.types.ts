import type {
  CpuDetailRecord,
  CpuMobileListRecord,
  CpuMobilePcListingRecord,
  CpuSummaryRecord,
} from './persistence/cpu.prisma'
import type { UpdateCpuInput } from '@/features/hardware/cpu/shared/cpu.types'
import type { PaginationResult } from '@/schemas/pagination'

export type {
  CpuDeleteGuardRecord,
  CpuDetailRecord,
  CpuModelNameConflictRecord,
  CpuSummaryRecord,
} from './persistence/cpu.prisma'

export type CpuListResult = {
  cpus: CpuDetailRecord[]
  pagination: PaginationResult
}

export type CpuOptionsResult = {
  cpus: CpuSummaryRecord[]
  hasMore: boolean
}

export type CpuMobileListResult = {
  cpus: CpuMobileListRecord[]
  pagination: PaginationResult
}

export type CpuMobilePcListingResult = {
  cpus: CpuMobilePcListingRecord[]
}

export type UpdateCpuData = Omit<UpdateCpuInput, 'id'>

export type CpuModelNameConflictInput = {
  brandId: string
  modelName: string
  excludeId?: string
}
