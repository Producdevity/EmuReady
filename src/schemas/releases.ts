import { z } from 'zod'

export const GetLatestReleaseSchema = z.object({
  channel: z.enum(['stable', 'beta']).optional(),
})

export const SignDownloadSchema = z.object({
  releaseId: z.string().uuid(),
})
