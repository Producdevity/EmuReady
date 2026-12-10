import { z } from 'zod'

export const DriverReleaseSchema = z.object({
  label: z.string(),
  value: z.string(),
})

export const DriverVersionsSchema = z.object({
  releases: z.array(DriverReleaseSchema),
  rateLimited: z.boolean(),
  errorMessage: z.string().optional(),
})

export type DriverRelease = z.infer<typeof DriverReleaseSchema>
export type DriverVersions = z.infer<typeof DriverVersionsSchema>
