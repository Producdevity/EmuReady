import { z } from 'zod'
import { LOOKUP_PAGINATION } from '@/data/constants'
import { SortDirectionSchema } from '@/schemas/common'
import { LookupPaginationInputSchema, refinePaginationOffset } from '@/schemas/pagination'

export const SoCSortField = z.enum(['name', 'manufacturer', 'devicesCount'])

export const GetSoCsSchema = z
  .object({
    search: z.string().optional(),
    limit: z.number().int().safe().default(20),
    offset: z.number().int().safe().default(0),
    page: z.number().int().safe().optional(),
    sortField: SoCSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
  })
  .superRefine(refinePaginationOffset)
  .optional()

export const GetSoCOptionsSchema = z
  .object({
    search: z.string().optional(),
  })
  .merge(LookupPaginationInputSchema)
  .optional()

export const GetSoCByIdSchema = z.object({
  id: z.string().uuid(),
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

export const UpdateSoCSchema = CreateSoCSchema.extend({ id: z.string().uuid() })

export const DeleteSoCSchema = z.object({
  id: z.string().uuid(),
})

export const GetSoCsByIdsSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(LOOKUP_PAGINATION.MAX_LIMIT),
})

export type GetSoCsInput = z.input<typeof GetSoCsSchema>
export type GetSoCOptionsInput = z.input<typeof GetSoCOptionsSchema>
export type CreateSoCInput = z.infer<typeof CreateSoCSchema>
export type UpdateSoCInput = z.infer<typeof UpdateSoCSchema>
