import * as z from 'zod'
import { PAGINATION } from '@/data/constants'
import { ListingType, SortDirectionSchema, WebUrlSchema } from '@/schemas/common'
import { CustomFieldDefinitionRecordSchema } from '@/schemas/customFieldDefinition'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'

export const EmulatorSortField = z.enum(['name', 'systemCount', 'listingCount'])
export type EmulatorSortField = z.output<typeof EmulatorSortField>

export const GetEmulatorsSchema = z
  .object({
    search: z.string().optional(),
    systemId: z.uuid().optional(),
    reportType: ListingType.optional(),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    offset: z.number().int().min(0).default(0),
    page: z.number().int().min(1).optional(),
    sortField: EmulatorSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const GetEmulatorByIdSchema = z.object({ id: z.uuid() })

export const GetVerifiedDevelopersForEmulatorSchema = z.object({
  emulatorId: z.uuid(),
})

export const CreateEmulatorSchema = z.object({
  name: z.string().min(1),
  logo: z.string().optional(),
  description: z.string().optional(),
  repositoryUrl: WebUrlSchema.optional(),
  officialUrl: WebUrlSchema.optional(),
  androidGithubRepoUrl: WebUrlSchema.optional(),
})

export const UpdateEmulatorSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  logo: z.string().nullish(),
  description: z.string().nullish(),
  repositoryUrl: WebUrlSchema.nullish(),
  officialUrl: WebUrlSchema.nullish(),
  androidGithubRepoUrl: WebUrlSchema.nullish(),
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

const ReportCountsSchema = z.object({ listings: z.number().int(), pcListings: z.number().int() })

const EmulatorListItemSchema = EmulatorRecordSchema.extend({
  systems: z.array(EmulatorSystemSchema),
  verifiedDevelopers: z.array(VerifiedDeveloperSchema),
  _count: ReportCountsSchema.extend({ systems: z.number().int() }),
})

export const EmulatorsOutputSchema = z.object({
  emulators: z.array(EmulatorListItemSchema),
  pagination: PaginationResultSchema,
})

export const EmulatorOutputSchema = EmulatorListItemSchema.extend({
  customFieldDefinitions: z.array(CustomFieldDefinitionRecordSchema),
  _count: ReportCountsSchema.extend({
    systems: z.number().int(),
    customFieldDefinitions: z.number().int(),
  }),
})

export const EmulatorReportCountsOutputSchema = ReportCountsSchema

export const EmulatorStatsOutputSchema = z.object({
  total: z.number().int(),
  withListings: z.number().int(),
  withSystems: z.number().int(),
})

export const VerifiedDeveloperStatusOutputSchema = z.boolean()

export const TrendingEmulatorsOutputSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    logo: z.string().nullable(),
    description: z.string().nullable(),
    systems: z.array(z.string()),
    _count: ReportCountsSchema,
    listingCount: z.number().int(),
  }),
)

const MobileEmulatorSchema = EmulatorRecordSchema.extend({
  systems: z.array(EmulatorSystemSchema),
  _count: ReportCountsSchema,
})

export const MobileEmulatorsOutputSchema = z.array(MobileEmulatorSchema)
export const MobileEmulatorOutputSchema = MobileEmulatorSchema.nullable()
