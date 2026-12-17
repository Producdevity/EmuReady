import { z } from 'zod'
import { SignedInt32Schema } from '@/schemas/common'

export const AdminCreateReleaseSchema = z.object({
  channel: z.enum(['stable', 'beta']),
  versionCode: SignedInt32Schema.positive(),
  versionName: z.string().min(1).max(50),
  fileKey: z.string().min(1),
  fileSha256: z.string().min(32),
  sizeBytes: z.union([z.number().int().positive(), z.bigint().positive()]),
  notes: z.string().max(5000).optional(),
})

export const AdminListReleasesSchema = z.object({
  channel: z.enum(['stable', 'beta']).optional(),
  limit: z.number().int().min(1).max(100).optional(),
})

export type AdminCreateReleaseInput = z.infer<typeof AdminCreateReleaseSchema>

export const AdminGetUploadUrlSchema = AdminCreateReleaseSchema.pick({
  channel: true,
  versionName: true,
}).extend({
  fileName: z.string().optional(),
})

export const AdminPublishLatestSchema = AdminCreateReleaseSchema.pick({
  channel: true,
  versionCode: true,
  versionName: true,
}).extend({
  fileKey: z.string().min(1),
  fileSha256: z.string().min(32),
  sizeBytes: z.number().int().positive(),
  notesUrl: z.url().optional(),
})

export const AdminDeleteReleaseSchema = z.object({
  id: z.uuid(),
  deleteFile: z.boolean(),
})

export const AdminDeleteReleaseOutputSchema = z.object({
  id: z.uuid(),
  fileDeleted: z.boolean(),
  latestRepublished: z.boolean().nullable(),
})

export const AdminUploadUrlOutputSchema = z.object({ key: z.string(), url: z.string() })

export const AdminPublishLatestOutputSchema = z.object({
  ok: z.literal(true),
  latestUrl: z.string(),
})
