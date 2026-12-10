import { z } from 'zod'
import { SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'

export const EmulatorSortField = z.enum(['name', 'systemCount', 'listingCount'])

export const GetEmulatorsSchema = z
  .object({
    search: z.string().optional(),
    systemId: z.string().uuid().optional(),
    hasPcReports: z.literal(true).optional(),
    limit: z.number().int().safe().default(20),
    offset: z.number().int().safe().default(0),
    page: z.number().int().safe().optional(),
    sortField: EmulatorSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
  })
  .superRefine(refinePaginationOffset)
  .optional()

export const GetEmulatorByIdSchema = z.object({ id: z.string().uuid() })

export const GetVerifiedDevelopersForEmulatorSchema = z.object({
  emulatorId: z.string().uuid(),
})

export const CreateEmulatorSchema = z.object({
  name: z.string().min(1),
  logo: z.string().optional(),
  description: z.string().optional(),
  repositoryUrl: z.string().url().optional(),
  officialUrl: z.string().url().optional(),
  androidGithubRepoUrl: z.string().url().optional(),
})

export const UpdateEmulatorSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  logo: z.string().optional(),
  description: z.string().optional(),
  repositoryUrl: z.string().url().optional(),
  officialUrl: z.string().url().optional(),
  androidGithubRepoUrl: z.string().url().optional(),
})

export const DeleteEmulatorSchema = z.object({ id: z.string().uuid() })

export const UpdateSupportedSystemsSchema = z.object({
  emulatorId: z.string().uuid(),
  systemIds: z.array(z.string().uuid()),
})

export type GetEmulatorsInput = z.input<typeof GetEmulatorsSchema>
export type CreateEmulatorInput = z.infer<typeof CreateEmulatorSchema>
export type UpdateEmulatorInput = z.infer<typeof UpdateEmulatorSchema>
export type UpdateSupportedSystemsInput = z.infer<typeof UpdateSupportedSystemsSchema>
