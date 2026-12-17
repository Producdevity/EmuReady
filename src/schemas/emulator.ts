import { z } from 'zod'
import { SortDirectionSchema } from '@/schemas/common'
import { CustomFieldDefinitionRecordSchema } from '@/schemas/customFieldDefinition'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'

export const EmulatorSortField = z.enum(['name', 'systemCount', 'listingCount'])

export const GetEmulatorsSchema = z
  .object({
    search: z.string().optional(),
    systemId: z.uuid().optional(),
    hasPcReports: z.literal(true).optional(),
    limit: z.number().int().default(20),
    offset: z.number().int().default(0),
    page: z.number().int().optional(),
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

const EmulatorRecordSchema = z.object({
  id: z.string(),
  name: z.string(),
  logo: z.string().nullable(),
  description: z.string().nullable(),
  repositoryUrl: z.string().nullable(),
  officialUrl: z.string().nullable(),
  androidGithubRepoUrl: z.string().nullable(),
})

const EmulatorSystemSchema = z.object({
  id: z.string(),
  name: z.string(),
  key: z.string().nullable(),
})

const VerifiedDeveloperSchema = z.object({
  id: z.string(),
  userId: z.string(),
  emulatorId: z.string(),
  verifiedAt: z.date(),
  user: z.object({
    id: z.string(),
    name: z.string().nullable(),
    profileImage: z.string().nullable(),
  }),
})

const EmulatorListItemSchema = EmulatorRecordSchema.extend({
  systems: z.array(EmulatorSystemSchema),
  verifiedDevelopers: z.array(VerifiedDeveloperSchema),
  _count: z.object({ listings: z.number().int(), systems: z.number().int() }),
})

// The input accepts any integer limit and page, so the derived values are unbounded too.
const EmulatorPaginationResultSchema = PaginationResultSchema.extend({
  pages: z.number().int(),
  page: z.number().int(),
  offset: z.number().int(),
  limit: z.number().int(),
})

export const EmulatorsOutputSchema = z.object({
  emulators: z.array(EmulatorListItemSchema),
  pagination: EmulatorPaginationResultSchema,
})

export const EmulatorOutputSchema = EmulatorListItemSchema.extend({
  customFieldDefinitions: z.array(CustomFieldDefinitionRecordSchema),
  _count: z.object({
    listings: z.number().int(),
    systems: z.number().int(),
    customFieldDefinitions: z.number().int(),
  }),
})

export const EmulatorStatsOutputSchema = z.object({
  total: z.number().int(),
  withListings: z.number().int(),
  withSystems: z.number().int(),
})

export const VerifiedDeveloperStatusOutputSchema = z.object({ id: z.string() }).nullable()

export const TrendingEmulatorsOutputSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    logo: z.string().nullable(),
    description: z.string().nullable(),
    systems: z.array(z.string()),
    listingCount: z.number().int(),
  }),
)

const MobileEmulatorSchema = EmulatorRecordSchema.extend({
  systems: z.array(EmulatorSystemSchema),
  _count: z.object({ listings: z.number().int() }),
})

export const MobileEmulatorsOutputSchema = z.array(MobileEmulatorSchema)
export const MobileEmulatorOutputSchema = MobileEmulatorSchema.nullable()
