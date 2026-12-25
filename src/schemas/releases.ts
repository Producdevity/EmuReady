import * as z from 'zod'

export const GetLatestReleaseSchema = z.object({
  channel: z.enum(['stable', 'beta']).optional(),
})

export const SignDownloadSchema = z.object({
  releaseId: z.uuid(),
})

export const LatestReleaseOutputSchema = z
  .object({
    id: z.string(),
    channel: z.string(),
    versionCode: z.number().int(),
    versionName: z.string(),
    apkUrl: z.string(),
    sha256: z.string(),
    sizeBytes: z.number().int().nonnegative(),
    createdAt: z.date(),
    notes: z.string().nullable(),
  })
  .nullable()
