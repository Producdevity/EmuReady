import * as z from 'zod'
import { HOME_PAGE_LIMITS, LOOKUP_PAGINATION, PAGINATION } from '@/data/constants'
import { SortDirectionSchema } from '@/schemas/common'
import { DeviceBrandRefSchema, DeviceBrandSchema } from '@/schemas/deviceBrand'
import {
  LookupPaginationInputSchema,
  PaginationResultSchema,
  refinePaginationOffset,
} from '@/schemas/pagination'
import { SoCOptionSchema, SoCSchema } from '@/schemas/soc'

export const DeviceSortField = z.enum(['brand', 'modelName', 'soc', 'listings'])
export type DeviceSortField = z.output<typeof DeviceSortField>

export const GetDevicesSchema = z
  .object({
    search: z.string().nullable().optional(),
    brandId: z.uuid().nullable().optional(),
    socId: z.uuid().nullable().optional(),
    limit: z.number().int().positive().default(PAGINATION.DEFAULT_LIMIT),
    offset: z.number().int().min(0).default(0),
    page: z.number().int().positive().optional(),
    sortField: DeviceSortField.nullable().optional(),
    sortDirection: SortDirectionSchema.nullable().optional(),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const GetDeviceOptionsSchema = z
  .object({
    search: z.string().nullable().optional(),
    brandId: z.uuid().nullable().optional(),
    socId: z.uuid().nullable().optional(),
  })
  .extend(LookupPaginationInputSchema.shape)
  .prefault({})

export const GetDeviceByIdSchema = z.object({ id: z.uuid() })
export const GetDevicesByIdsSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(LOOKUP_PAGINATION.MAX_LIMIT),
})

export const CreateDeviceSchema = z.object({
  brandId: z.uuid(),
  modelName: z.string().min(1),
  socId: z.uuid().nullable().optional(),
})

export const UpdateDeviceSchema = z.object({
  id: z.uuid(),
  brandId: z.uuid(),
  modelName: z.string().min(1),
  socId: z.uuid().nullable().optional(),
})

export const DeleteDeviceSchema = z.object({ id: z.uuid() })

export const GetTrendingDevicesSummarySchema = z.object({
  limit: z.number().int().min(1).max(20).default(HOME_PAGE_LIMITS.TRENDING_DEVICES),
})

const DeviceRecordSchema = z.object({
  id: z.string(),
  brandId: z.string(),
  modelName: z.string(),
  socId: z.string().nullable(),
})

const DeviceWithRefsSchema = DeviceRecordSchema.extend({
  brand: DeviceBrandRefSchema,
  soc: SoCOptionSchema.nullable(),
})

export const DeviceWithCountsOutputSchema = DeviceRecordSchema.extend({
  brand: DeviceBrandSchema,
  soc: SoCSchema.nullable(),
  _count: z.object({ listings: z.number().int() }),
})

export const DevicesOutputSchema = z.object({
  devices: z.array(DeviceWithCountsOutputSchema),
  pagination: PaginationResultSchema,
})
export const DeviceStatsOutputSchema = z.object({
  total: z.number().int(),
  withListings: z.number().int(),
  withoutListings: z.number().int(),
})
export const DeviceOptionsOutputSchema = z.object({
  devices: z.array(
    z.object({
      id: z.string(),
      modelName: z.string(),
      brand: DeviceBrandRefSchema,
      soc: SoCOptionSchema.nullable(),
    }),
  ),
  hasMore: z.boolean(),
})
export const DevicesByIdsOutputSchema = z.array(DeviceWithRefsSchema)

const TrendingDeviceSchema = z.object({
  id: z.string(),
  modelName: z.string(),
  brandName: z.string(),
  brandId: z.string(),
  socName: z.string().nullable(),
  recentListingCount: z.number().int(),
})
export const TrendingDevicesOutputSchema = z.array(TrendingDeviceSchema)
export const TrendingDevicesSummaryOutputSchema = z.object({
  allTime: TrendingDevicesOutputSchema,
  thisMonth: TrendingDevicesOutputSchema,
  thisWeek: TrendingDevicesOutputSchema,
})

export const MobileDeviceSummarySchema = z.object({
  id: z.string(),
  modelName: z.string(),
  brandName: z.string(),
  socName: z.string().nullable(),
  listingsCount: z.number().int(),
})
export type MobileDeviceSummary = z.output<typeof MobileDeviceSummarySchema>

export const MobileDevicesOutputSchema = z.object({
  devices: z.array(MobileDeviceSummarySchema),
  pagination: PaginationResultSchema,
})
export const MobileDeviceOutputSchema = DeviceWithRefsSchema.extend({
  _count: z.object({ listings: z.number().int() }),
})

export type TrendingDevice = z.output<typeof TrendingDeviceSchema>
export type TrendingDevicesSummary = z.output<typeof TrendingDevicesSummaryOutputSchema>
export type GetDevicesInput = z.output<typeof GetDevicesSchema>
export type GetDeviceOptionsInput = z.output<typeof GetDeviceOptionsSchema>
export type CreateDeviceInput = z.infer<typeof CreateDeviceSchema>
export type UpdateDeviceInput = z.infer<typeof UpdateDeviceSchema>
export type GetDevicesByIdsInput = z.infer<typeof GetDevicesByIdsSchema>
