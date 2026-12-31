import * as z from 'zod'
import { LOOKUP_PAGINATION, PAGINATION } from '@/data/constants'
import { SortDirectionSchema } from '@/schemas/common'
import {
  LookupPaginationInputSchema,
  PaginationResultSchema,
  refinePaginationOffset,
} from '@/schemas/pagination'

export const SoCSortField = z.enum(['name', 'manufacturer', 'devicesCount'])
export type SoCSortField = z.output<typeof SoCSortField>

export const GetSoCsSchema = z
  .object({
    search: z.string().optional(),
    limit: z.number().int().positive().default(PAGINATION.DEFAULT_LIMIT),
    offset: z.number().int().min(0).default(0),
    page: z.number().int().positive().optional(),
    sortField: SoCSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const GetSoCOptionsSchema = z
  .object({
    search: z.string().optional(),
  })
  .extend(LookupPaginationInputSchema.shape)
  .prefault({})

export const GetSoCByIdSchema = z.object({
  id: z.uuid(),
})

export const SoCArchitectureSchema = z.enum(['ARM64', 'x86_64'])

export const CreateSoCSchema = z.object({
  name: z.string().min(1).max(255),
  manufacturer: z.string().min(1).max(255),
  architecture: SoCArchitectureSchema.nullish(),
  processNode: z.string().max(10).nullish(),
  cpuCores: z.number().int().positive().max(64).nullish(),
  gpuModel: z.string().max(255).nullish(),
})

export const UpdateSoCSchema = CreateSoCSchema.extend({ id: z.uuid() })

export const DeleteSoCSchema = z.object({
  id: z.uuid(),
})

export const GetSoCsByIdsSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(LOOKUP_PAGINATION.MAX_LIMIT),
})

export const SoCOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  manufacturer: z.string(),
})

export const SoCSchema = SoCOptionSchema.extend({
  architecture: z.string().nullable(),
  processNode: z.string().nullable(),
  cpuCores: z.number().int().nullable(),
  gpuModel: z.string().nullable(),
  createdAt: z.date(),
})

const SoCWithCountsSchema = SoCSchema.extend({
  _count: z.object({ devices: z.number().int() }),
})

export const SoCsOutputSchema = z.object({
  socs: z.array(SoCWithCountsSchema),
  pagination: PaginationResultSchema,
})
export const MobileSoCsOutputSchema = z.object({
  socs: z.array(SoCSchema),
  pagination: PaginationResultSchema,
})
export const SoCOptionsOutputSchema = z.object({
  socs: z.array(SoCOptionSchema),
  hasMore: z.boolean(),
})
export const SoCOptionListOutputSchema = z.array(SoCOptionSchema)
export const SoCStatsOutputSchema = z.object({
  total: z.number().int(),
  withDevices: z.number().int(),
  withoutDevices: z.number().int(),
})
export const SoCManufacturersOutputSchema = z.array(z.string())

export type GetSoCsInput = z.output<typeof GetSoCsSchema>
export type GetSoCOptionsInput = z.output<typeof GetSoCOptionsSchema>
export type CreateSoCInput = z.infer<typeof CreateSoCSchema>
export type UpdateSoCInput = z.infer<typeof UpdateSoCSchema>
