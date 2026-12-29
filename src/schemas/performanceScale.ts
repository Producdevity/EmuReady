import * as z from 'zod'
import { SignedInt32Schema, SortDirectionSchema } from '@/schemas/common'

export const PerformanceScaleSortField = z.enum(['label', 'rank'])
export type PerformanceScaleSortField = z.output<typeof PerformanceScaleSortField>

export const GetPerformanceScalesSchema = z
  .object({
    search: z.string().optional(),
    sortField: PerformanceScaleSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
  })
  .prefault({})

export const GetPerformanceScaleByIdSchema = z.object({ id: SignedInt32Schema })

export const CreatePerformanceScaleSchema = z.object({
  label: z.string().min(1),
  rank: SignedInt32Schema,
  description: z.string().nullish(),
})

export const UpdatePerformanceScaleSchema = z.object({
  id: SignedInt32Schema,
  label: z.string().min(1),
  rank: SignedInt32Schema,
  description: z.string().nullish(),
})

export const DeletePerformanceScaleSchema = z
  .object({
    id: SignedInt32Schema,
    replacementId: SignedInt32Schema.optional(),
  })
  .refine((data) => data.replacementId === undefined || data.replacementId !== data.id, {
    error: 'Replacement performance scale must be different from the deleted scale',
    path: ['replacementId'],
  })

export const PerformanceScaleOutputSchema = z.object({
  id: z.number().int(),
  label: z.string(),
  rank: z.number().int(),
  description: z.string().nullable(),
})

export const PerformanceScalesOutputSchema = z.array(PerformanceScaleOutputSchema)
export const PerformanceScalesWithCountsOutputSchema = z.array(
  PerformanceScaleOutputSchema.extend({
    _count: z.object({ listings: z.number().int(), pcListings: z.number().int() }),
  }),
)
export const PerformanceScaleStatsOutputSchema = z.object({
  total: z.number().int(),
  withListings: z.number().int(),
  withoutListings: z.number().int(),
})
export const MobilePerformanceScalesOutputSchema = z.array(
  PerformanceScaleOutputSchema.pick({ id: true, label: true, rank: true }),
)

export type GetPerformanceScalesInput = z.output<typeof GetPerformanceScalesSchema>
export type CreatePerformanceScaleInput = z.infer<typeof CreatePerformanceScaleSchema>
export type UpdatePerformanceScaleInput = z.infer<typeof UpdatePerformanceScaleSchema>
