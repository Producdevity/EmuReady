import { z } from 'zod'
import { SortDirectionSchema } from '@/schemas/common'
import { refinePaginationOffset } from '@/schemas/pagination'

export const EmulatorSortField = z.enum(['name', 'systemCount', 'listingCount'])

export const GetEmulatorsSchema = z
  .object({
    search: z.string().optional(),
    systemId: z.uuid().optional(),
    hasPcReports: z.literal(true).optional(),
    limit: z.number().int().safe().default(20),
    offset: z.number().int().safe().default(0),
    page: z.number().int().safe().optional(),
    sortField: EmulatorSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
  })
  .superRefine(refinePaginationOffset)
  .optional()

export const GetEmulatorByIdSchema = z.object({ id: z.uuid() })

export const GetVerifiedDevelopersForEmulatorSchema = z.object({
  emulatorId: z.uuid(),
})

export const CreateEmulatorSchema = z.object({
  name: z.string().min(1),
  logo: z.string().optional(),
  description: z.string().optional(),
  repositoryUrl: z.url().optional(),
  officialUrl: z.url().optional(),
  androidGithubRepoUrl: z.url().optional(),
})

export const UpdateEmulatorSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  logo: z.string().nullish(),
  description: z.string().nullish(),
  repositoryUrl: z.url().nullish(),
  officialUrl: z.url().nullish(),
  androidGithubRepoUrl: z.url().nullish(),
})

export const DeleteEmulatorSchema = z.object({ id: z.uuid() })

export const UpdateSupportedSystemsSchema = z.object({
  emulatorId: z.uuid(),
  systemIds: z.array(z.uuid()),
})
