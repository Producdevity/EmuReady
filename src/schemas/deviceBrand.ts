import * as z from 'zod'
import { LOOKUP_PAGINATION } from '@/data/constants'
import { SortDirectionSchema } from '@/schemas/common'

export const DeviceBrandSortField = z.enum(['name', 'devicesCount'])
export type DeviceBrandSortField = z.output<typeof DeviceBrandSortField>
const DeviceBrandCategory = z.enum(['cpu', 'gpu'])

export const GetDeviceBrandsSchema = z
  .object({
    search: z.string().optional(),
    category: DeviceBrandCategory.optional(),
    limit: z.number().int().positive().default(LOOKUP_PAGINATION.DEFAULT_LIMIT),
    sortField: DeviceBrandSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
  })
  .prefault({})

export const GetDeviceBrandByIdSchema = z.object({
  id: z.uuid(),
})

export const CreateDeviceBrandSchema = z.object({ name: z.string().min(1) })

export const UpdateDeviceBrandSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
})

export const DeleteDeviceBrandSchema = z.object({ id: z.uuid() })

export const DeviceBrandRefSchema = z.object({ id: z.string(), name: z.string() })

export const DeviceBrandSchema = DeviceBrandRefSchema.extend({ createdAt: z.date() })

export const DeviceBrandWithCountsOutputSchema = DeviceBrandSchema.extend({
  _count: z.object({ devices: z.number().int() }),
})

export const DeviceBrandsOutputSchema = z.array(DeviceBrandWithCountsOutputSchema)
export const DeviceBrandRefsOutputSchema = z.array(DeviceBrandRefSchema)

export type GetDeviceBrandsInput = z.output<typeof GetDeviceBrandsSchema>
export type CreateDeviceBrandInput = z.infer<typeof CreateDeviceBrandSchema>
export type UpdateDeviceBrandInput = z.infer<typeof UpdateDeviceBrandSchema>

export const DeviceBrandStatsOutputSchema = z.object({
  total: z.number().int(),
  withDevices: z.number().int(),
  withoutDevices: z.number().int(),
})
