import { z } from 'zod'
import { PAGINATION } from '@/data/constants'
import { HumanVerificationTokenSchema } from '@/features/human-verification/shared/schema'
import { SignedInt32Schema, SortDirectionSchema } from '@/schemas/common'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'
import { ApprovalStatus } from '@orm'

export const GameSortField = z.enum([
  'title',
  'system.name',
  'listingsCount',
  'submittedAt',
  'status',
])

export const GameListingFilter = z.enum(['all', 'withListings', 'noListings'])

export const GameApprovalStatusSchema = z.enum([
  ApprovalStatus.PENDING,
  ApprovalStatus.APPROVED,
  ApprovalStatus.REJECTED,
])

export const GetGamesSchema = z
  .object({
    systemId: z
      .uuid()
      .nullable()
      .optional()
      .or(z.literal('').transform(() => null)),
    search: z
      .string()
      .nullable()
      .optional()
      .or(z.literal('').transform(() => null)),
    status: GameApprovalStatusSchema.nullable().optional(),
    submittedBy: z.uuid().nullable().optional(),
    hideGamesWithNoListings: z.boolean().optional().default(false), // Keep for backward compatibility
    listingFilter: GameListingFilter.nullable().optional().default('withListings'),
    limit: z.number().int().positive().max(PAGINATION.MAX_LIMIT).default(100),
    offset: z.number().int().min(0).default(0),
    page: z.number().int().positive().optional(),
    sortField: GameSortField.nullable().optional(),
    sortDirection: SortDirectionSchema.nullable().optional(),
  })
  .refine(
    (input) => input.page === undefined || Number.isSafeInteger((input.page - 1) * input.limit),
    { message: 'Pagination offset exceeds the supported range', path: ['page'] },
  )
  .optional()
  .transform((data) => {
    if (!data) return data

    // Clean up any "undefined" strings that might come from URL parameters
    return {
      ...data,
      systemId: data.systemId === 'undefined' ? undefined : data.systemId,
      search: data.search === 'undefined' ? undefined : data.search,
    }
  })

export const GetGameByIdSchema = z.object({ id: z.uuid() })

export const CheckExistingByTgdbIdsSchema = z.object({
  tgdbGameIds: z.array(SignedInt32Schema).max(PAGINATION.MAX_LIMIT),
})

export const CheckExistingByNamesAndSystemsSchema = z.object({
  games: z.array(
    z.object({
      name: z.string(),
      systemId: z.uuid(),
    }),
  ),
})

const OptionalGameImageUrlSchema = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((value) => (value === '' ? null : value))

export const CreateGameSchema = z.object({
  title: z.string().min(1),
  systemId: z.uuid(),
  humanVerificationToken: HumanVerificationTokenSchema.optional(),
  imageUrl: OptionalGameImageUrlSchema,
  boxartUrl: OptionalGameImageUrlSchema,
  bannerUrl: OptionalGameImageUrlSchema,
  tgdbGameId: SignedInt32Schema.nullable().optional(),
  igdbGameId: z.number().nullable().optional(), // saved as metadata.igdbId
  isErotic: z.boolean().optional(),
})

export const UpdateGameSchema = z.object({
  id: z.uuid(),
  title: z.string().min(1),
  systemId: z.uuid(),
  imageUrl: OptionalGameImageUrlSchema,
  boxartUrl: OptionalGameImageUrlSchema,
  bannerUrl: OptionalGameImageUrlSchema,
  tgdbGameId: SignedInt32Schema.optional(),
  isErotic: z.boolean().optional(),
})

export const DeleteGameSchema = z.object({ id: z.uuid() })

export const OverrideGameStatusSchema = z.object({
  gameId: z.uuid(),
  newStatus: z.enum(ApprovalStatus),
  overrideNotes: z.string().optional(),
})

export const ApproveGameSchema = z.object({
  id: z.uuid(),
  status: z.enum([ApprovalStatus.APPROVED, ApprovalStatus.REJECTED]),
  notes: z.string().optional(),
})

export const BulkApproveGamesSchema = z.object({
  gameIds: z.array(z.uuid()).min(1, 'At least one game must be selected'),
})

export const BulkRejectGamesSchema = z.object({
  gameIds: z.array(z.uuid()).min(1, 'At least one game must be selected'),
  notes: z.string().optional(),
})

export const GetPendingGamesSchema = z
  .object({
    search: z.string().optional(),
    limit: z.number().int().default(50),
    offset: z.number().int().default(0),
    page: z.number().int().optional(),
    sortField: GameSortField.optional(),
    sortDirection: SortDirectionSchema.optional(),
  })
  .superRefine(refinePaginationOffset)
  .optional()

export const FindSwitchTitleIdSchema = z.object({
  gameName: z.string().min(2, 'Game name must be at least 2 characters'),
  maxResults: z.number().min(1).max(20).default(5),
})

export const GetBestSwitchTitleIdSchema = z.object({
  gameName: z.string().min(2, 'Game name must be at least 2 characters'),
})

export const GetSwitchGamesStatsSchema = z.object({}).optional()

export const FindThreeDsTitleIdSchema = z.object({
  gameName: z.string().min(2, 'Game name must be at least 2 characters'),
  maxResults: z.number().min(1).max(20).default(5),
})

export const GetBestThreeDsTitleIdSchema = z.object({
  gameName: z.string().min(2, 'Game name must be at least 2 characters'),
})

export const GetThreeDsGamesStatsSchema = z.object({}).optional()
export type ApproveGameInput = z.infer<typeof ApproveGameSchema>

const GameRecordSchema = z.object({
  id: z.string(),
  title: z.string(),
  normalizedTitle: z.string().nullable(),
  systemId: z.string(),
  imageUrl: z.string().nullable(),
  boxartUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  tgdbGameId: z.number().nullable(),
  metadata: z.unknown(),
  isErotic: z.boolean(),
  ageRating: z.string().nullable(),
  status: GameApprovalStatusSchema,
  submittedBy: z.string().nullable(),
  submittedAt: z.date().nullable(),
  approvedBy: z.string().nullable(),
  approvedAt: z.date().nullable(),
  createdAt: z.date(),
})

const GameSubmitterSchema = z.object({ id: z.string(), name: z.string().nullable() })

const GameListItemSchema = GameRecordSchema.extend({
  system: z.object({ id: z.string(), name: z.string() }),
  submitter: GameSubmitterSchema.nullable().optional(),
  _count: z.object({ listings: z.number(), pcListings: z.number() }),
})

export const GameStatsOutputSchema = z.object({
  pending: z.number().int(),
  approved: z.number().int(),
  rejected: z.number().int(),
  total: z.number().int(),
})

export const GameUpdateOutputSchema = z.object({
  id: z.string(),
  title: z.string(),
  imageUrl: z.string().nullable(),
  boxartUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  isErotic: z.boolean(),
})

export const PendingGamesOutputSchema = z.object({
  games: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      imageUrl: z.string().nullable(),
      boxartUrl: z.string().nullable(),
      bannerUrl: z.string().nullable(),
      tgdbGameId: z.number().nullable(),
      metadata: z.unknown(),
      isErotic: z.boolean(),
      status: GameApprovalStatusSchema,
      submittedAt: z.date().nullable(),
      system: z.object({
        id: z.string(),
        name: z.string(),
        key: z.string().nullable(),
        tgdbPlatformId: z.number().nullable(),
      }),
      submitter: z
        .object({
          id: z.string(),
          name: z.string().nullable(),
          email: z.string(),
          profileImage: z.string().nullable(),
        })
        .nullable(),
    }),
  ),
  pagination: PaginationResultSchema,
})

export const GamesListOutputSchema = z.object({
  games: z.array(GameListItemSchema),
  pagination: PaginationResultSchema,
})

export const GameDetailsOutputSchema = GameRecordSchema.extend({
  system: z.object({
    id: z.string(),
    name: z.string(),
    key: z.string().nullable(),
    tgdbPlatformId: z.number().nullable(),
    emulators: z.array(z.object({ id: z.string(), name: z.string() })),
  }),
  submitter: GameSubmitterSchema.nullable(),
})

export const ExistingGamesByTgdbIdOutputSchema = z.record(
  z.string(),
  z.object({ id: z.string(), title: z.string(), systemName: z.string() }),
)

export const ExistingGamesByNameAndSystemOutputSchema = z.record(z.string(), z.string())
