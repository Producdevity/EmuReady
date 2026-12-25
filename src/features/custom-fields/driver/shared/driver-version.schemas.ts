import * as z from 'zod'
import { createOffsetPaginationInputSchema } from '@/schemas/pagination'

export const DriverReleaseSchema = z.object({
  label: z.string(),
  value: z.string(),
})

export const DriverVersionsSchema = z.object({
  releases: z.array(DriverReleaseSchema),
  rateLimited: z.boolean(),
  errorMessage: z.string().optional(),
})

export const SearchDriverVersionsSchema = z
  .object({ search: z.string().max(200).default('') })
  .extend(createOffsetPaginationInputSchema().shape)
  .prefault({})

export const DriverVersionsPageSchema = DriverVersionsSchema.extend({ hasMore: z.boolean() })

export const GetDriverVersionByFilenameSchema = z.object({
  filename: z.string().trim().min(1).max(500),
})

export type DriverRelease = z.infer<typeof DriverReleaseSchema>
export type DriverVersions = z.infer<typeof DriverVersionsSchema>
export type DriverVersionsPage = z.infer<typeof DriverVersionsPageSchema>
export type SearchDriverVersionsInput = z.output<typeof SearchDriverVersionsSchema>
