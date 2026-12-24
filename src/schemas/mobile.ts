import { z } from 'zod'
import { PAGINATION } from '@/data/constants'
import {
  MobileNotificationPreferenceTypeSchema,
  NotificationIdSchema,
} from '@/features/notifications/shared/notifications.schemas'
import { ReportStatsSchema } from '@/features/reports/approval/shared/report-review.schemas'
import {
  CreateHandheldReportSchema,
  CreatePcReportSchema,
} from '@/features/reports/create/shared/report-create.schemas'
import {
  UpdateHandheldReportSchema,
  UpdatePcReportSchema,
} from '@/features/reports/edit/shared/report-edit.schemas'
import { FlagStatsSchema } from '@/features/reports/flag/shared/report-flag.schemas'
import { ReportAnswersSchema } from '@/features/reports/shared/report-input.schemas'
import { JsonValueSchema, SignedInt32Schema } from '@/schemas/common'
import { PaginationResultSchema, refinePaginationOffset } from '@/schemas/pagination'
import { ApprovalStatus, ReportStatus, PcOs, NotificationType } from '@orm'

const MOBILE_SEARCH_QUERY_MAX_LENGTH = 100
const MOBILE_GAME_NAME_MAX_LENGTH = 120
const MOBILE_EMULATOR_NAME_MAX_LENGTH = 100
const MOBILE_DEVICE_MODEL_MAX_LENGTH = 120
const MOBILE_DEVICE_BRAND_MAX_LENGTH = 80
const MOBILE_SYSTEM_FILTER_LIMIT = 100
const CATALOG_MIN_LISTING_COUNT_MAX = 100

export const GetGameByIdSchema = z.object({
  id: z.uuid(),
})

export const GetListingByIdSchema = z.object({
  id: z.uuid(),
})

export const GetListingEmulatorConfigSchema = z.object({
  listingId: z.uuid(),
  emulatorType: z.enum(['azahar', 'eden', 'gamenative']).optional(),
  packageName: z
    .enum([
      'dev.eden.eden_emulator',
      'dev.legacy.eden_emulator',
      'com.miHoYo.Yuanshen',
      'app.gamenative',
    ])
    .optional(),
})

export const GetListingsByGameSchema = z.object({
  gameId: z.uuid(),
})

export const SearchGamesSchema = z.object({
  query: z.string().min(1).max(MOBILE_SEARCH_QUERY_MAX_LENGTH),
})

export const FindSwitchTitleIdMobileSchema = z.object({
  gameName: z
    .string()
    .min(2, 'Game name must be at least 2 characters')
    .max(MOBILE_GAME_NAME_MAX_LENGTH),
  maxResults: z.number().min(1).max(20).default(5),
})

export const GetBestSwitchTitleIdMobileSchema = z.object({
  gameName: z
    .string()
    .min(2, 'Game name must be at least 2 characters')
    .max(MOBILE_GAME_NAME_MAX_LENGTH),
})

export const GetSwitchGamesStatsMobileSchema = z.object({}).optional()

export const FindThreeDsTitleIdMobileSchema = z.object({
  gameName: z
    .string()
    .min(2, 'Game name must be at least 2 characters')
    .max(MOBILE_GAME_NAME_MAX_LENGTH),
  maxResults: z.number().min(1).max(20).default(5),
})

export const GetBestThreeDsTitleIdMobileSchema = z.object({
  gameName: z
    .string()
    .min(2, 'Game name must be at least 2 characters')
    .max(MOBILE_GAME_NAME_MAX_LENGTH),
})

export const GetThreeDsGamesStatsMobileSchema = z.object({}).optional()

export const FindSteamAppIdMobileSchema = z.object({
  gameName: z
    .string()
    .min(2, 'Game name must be at least 2 characters')
    .max(MOBILE_GAME_NAME_MAX_LENGTH),
  maxResults: z.number().min(1).max(20).default(5),
})

export const GetBestSteamAppIdMobileSchema = z.object({
  gameName: z
    .string()
    .min(2, 'Game name must be at least 2 characters')
    .max(MOBILE_GAME_NAME_MAX_LENGTH),
})

export const GetSteamGamesStatsMobileSchema = z.object({}).nullish()

export const BatchBySteamAppIdsSchema = z.object({
  steamAppIds: z
    .array(z.string())
    .min(1, 'At least one Steam App ID is required')
    .max(1000, 'Maximum 1000 Steam App IDs per request')
    .describe('Steam App IDs to lookup (1-1000)'),
  emulatorName: z
    .string()
    .max(MOBILE_EMULATOR_NAME_MAX_LENGTH)
    .optional()
    .describe('Filter handheld reports by emulator name'),
  maxListingsPerGame: z
    .number()
    .min(1)
    .max(50)
    .default(1)
    .describe('Maximum handheld reports per game (1-50)'),
  showNsfw: z.boolean().default(false).describe('Include NSFW games'),
  minimal: z
    .boolean()
    .default(false)
    .describe('Return minimal response with only essential fields'),
})

const BatchSteamSocSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    manufacturer: z.string().nullable(),
    architecture: z.string().nullable(),
    processNode: z.string().nullable(),
    cpuCores: z.number().nullable(),
    gpuModel: z.string().nullable(),
  })
  .loose()

const BatchSteamDeviceSchema = z
  .object({
    id: z.string(),
    modelName: z.string(),
    soc: BatchSteamSocSchema.nullable(),
  })
  .loose()

const BatchSteamEmulatorSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    logo: z.string().nullable(),
  })
  .loose()

const BatchSteamPerformanceSchema = z
  .object({
    id: z.number(),
    label: z.string(),
    rank: z.number(),
    description: z.string().nullable(),
  })
  .loose()

const BatchSteamListingSummarySchema = z
  .object({
    id: z.string().nullable(),
    notes: z.string().nullable(),
    upvoteCount: z.number(),
    downvoteCount: z.number(),
    voteCount: z.number(),
    successRate: z.number().nullable(),
  })
  .loose()

const BatchSteamListingSchema = BatchSteamListingSummarySchema.extend({
  id: z.string(),
  deviceId: z.string(),
  gameId: z.string(),
  emulatorId: z.string(),
  performanceId: z.number(),
  device: BatchSteamDeviceSchema,
  emulator: BatchSteamEmulatorSchema,
  performance: BatchSteamPerformanceSchema,
  customFieldValues: z.array(
    z
      .object({
        id: z.string(),
        listingId: z.string(),
        customFieldDefinitionId: z.string(),
        value: JsonValueSchema,
        customFieldDefinition: z
          .object({
            id: z.string(),
            type: z.string(),
            label: z.string(),
            name: z.string(),
          })
          .loose(),
      })
      .loose(),
  ),
}).loose()

const BatchSteamGameSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    normalizedTitle: z.string().nullable().optional(),
    systemId: z.string(),
    imageUrl: z.string().nullable(),
    boxartUrl: z.string().nullable(),
    bannerUrl: z.string().nullable(),
    tgdbGameId: z.number().nullable(),
    metadata: z.unknown(),
    isErotic: z.boolean(),
    ageRating: z.string().nullable().optional(),
    status: z.string(),
    createdAt: z.date(),
    system: z
      .object({
        id: z.string(),
        name: z.string(),
        key: z.string().nullable(),
      })
      .loose(),
    _count: z
      .object({
        listings: z.number(),
      })
      .loose(),
    listings: z.array(BatchSteamListingSchema),
  })
  .loose()

export const BatchSteamFullResultSchema = z
  .object({
    steamAppId: z.string(),
    game: BatchSteamGameSchema.nullable(),
    matchStrategy: z.enum(['metadata', 'exact', 'normalized', 'not_found']),
  })
  .loose()

const BatchSteamMinimalResultSchema = z
  .object({
    game_id: z.string().nullable(),
    steam_app_id: z.string(),
    title: z.string().nullable(),
    performance: BatchSteamPerformanceSchema.nullable(),
    emulator: BatchSteamEmulatorSchema.nullable(),
    device: BatchSteamDeviceSchema.nullable(),
    listing: BatchSteamListingSummarySchema.nullable(),
  })
  .loose()

export const BatchBySteamAppIdsResponseSchema = z
  .object({
    success: z.literal(true),
    results: z.array(z.union([BatchSteamFullResultSchema, BatchSteamMinimalResultSchema])),
    totalRequested: z.number(),
    totalFound: z.number(),
    totalNotFound: z.number(),
  })
  .loose()

export type BatchGameResult = z.output<typeof BatchSteamFullResultSchema>
export type MinimalGameResult = z.output<typeof BatchSteamMinimalResultSchema>
export type BatchBySteamAppIdsResponse = z.output<typeof BatchBySteamAppIdsResponseSchema>

export const GetUserProfileSchema = z.object({
  userId: z.uuid(),
})

export const GetUserListingsSchema = z.object({
  userId: z.uuid(),
})

export const CreateListingSchema = CreateHandheldReportSchema.extend({
  customFieldValues: z
    .array(z.object({ customFieldDefinitionId: z.uuid(), value: JsonValueSchema }))
    .nullish(),
})

export const UpdateListingSchema = UpdateHandheldReportSchema.partial({
  performanceId: true,
}).strict()

export const MobileListingCommentSchema = z.object({
  id: z.uuid(),
  content: z.string(),
  listingId: z.uuid(),
  parentId: z.uuid().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
  deletedAt: z.date().nullable(),
  isEdited: z.boolean(),
  score: z.number().int(),
  user: z.object({
    id: z.uuid(),
    name: z.string().nullable(),
    profileImage: z.string().nullable(),
  }),
})

export const GetUserVotesSchema = z.object({
  commentIds: z.array(z.uuid()).min(1).max(100),
})

export const UpdateProfileSchema = z.object({
  name: z.string().optional(),
  bio: z.string().optional(),
})

export const GetListingsSchema = z
  .object({
    page: z
      .number()
      .int()
      .min(1)
      .default(1)
      .nullable()
      .transform((val) => val ?? 1)
      .describe('Page number for pagination'),
    limit: z
      .number()
      .int()
      .min(1)
      .max(50)
      .default(20)
      .describe('Number of results per page (1-50)'),
    gameIds: z.array(z.uuid()).optional().describe('Filter by game IDs'),
    systemIds: z.array(z.uuid()).optional().describe('Filter by system IDs'),
    deviceIds: z.array(z.uuid()).optional().describe('Filter by device IDs'),
    socIds: z.array(z.uuid()).optional().describe('Filter by SoC IDs'),
    emulatorIds: z.array(z.uuid()).optional().describe('Filter by emulator IDs'),
    performanceIds: z
      .array(
        z.union([
          SignedInt32Schema,
          z
            .string()
            .transform(Number)
            .refine((value) => SignedInt32Schema.safeParse(value).success, {
              error: 'Performance ID must be a signed 32-bit integer',
            }),
        ]),
      )
      .optional()
      .describe('Filter by performance IDs as integers or numeric strings'),
    search: z
      .string()
      .max(MOBILE_SEARCH_QUERY_MAX_LENGTH)
      .optional()
      .describe('Search handheld reports by game name'),
    includeCustomFieldValues: z
      .boolean()
      .default(true)
      .describe(
        'Set to false to leave out customFieldValues, which makes the response much smaller. byId always returns them',
      ),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})
  .describe('Get handheld reports with optional filters and pagination')

export type GetListingsInput = z.infer<typeof GetListingsSchema>

export const GetGamesSchema = z
  .object({
    search: z.string().max(MOBILE_SEARCH_QUERY_MAX_LENGTH).optional(),
    systemId: z.uuid().optional(),
    page: z
      .number()
      .int()
      .min(1)
      .default(1)
      .nullable()
      .transform((val) => val ?? 1),
    limit: z.number().int().min(1).max(50).default(20),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const GameMobileSchema = z.object({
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
  status: z.enum(ApprovalStatus),
  createdAt: z.date(),
  system: z.object({
    id: z.string(),
    name: z.string(),
    key: z.string().nullable(),
  }),
  _count: z.object({
    listings: z.number(),
  }),
})

export const GameMobileListSchema = z.array(GameMobileSchema)

export const GetGamesResponseSchema = z.object({
  games: z.array(GameMobileSchema),
  pagination: PaginationResultSchema,
})

export const GetDevicesSchema = z
  .object({
    search: z
      .string()
      .max(MOBILE_SEARCH_QUERY_MAX_LENGTH)
      .optional()
      .describe('Search devices by name'),
    brandId: z.uuid().optional().describe('Filter by brand ID'),
    page: z
      .number()
      .int()
      .min(1)
      .default(1)
      .nullable()
      .transform((val) => val ?? 1)
      .describe('Page number for pagination'),
    limit: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .default(50)
      .describe('Number of results to return (1-1000)'),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})
  .describe('Get devices with optional filters')

export const GetEmulatorsSchema = z.object({
  systemId: z.uuid().optional(),
  search: z.string().max(MOBILE_SEARCH_QUERY_MAX_LENGTH).optional(),
  limit: z.number().int().min(1).max(100).default(50),
})

export const GetEmulatorByIdSchema = z.object({
  id: z.uuid(),
})

export const GetNotificationsSchema = z
  .object({
    page: z
      .number()
      .int()
      .min(1)
      .default(1)
      .nullable()
      .transform((val) => val ?? 1)
      .describe('Page number for pagination'),
    limit: z
      .number()
      .int()
      .min(1)
      .max(50)
      .default(20)
      .describe('Number of results per page (1-50)'),
    unreadOnly: z.boolean().default(false).describe('Show only unread notifications'),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})
  .describe('Get notifications with optional filters and pagination')

export const MarkNotificationReadSchema = z.object({
  notificationId: NotificationIdSchema,
})

export const MobileNotificationPreferenceTypeListSchema = z.array(
  MobileNotificationPreferenceTypeSchema,
)

export const UpdateNotificationPreferenceMobileSchema = z.object({
  type: z.enum(NotificationType),
  inAppEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
})

export const SearchSuggestionsSchema = z.object({
  query: z.string().min(1).max(MOBILE_SEARCH_QUERY_MAX_LENGTH),
  limit: z.number().min(1).max(20).default(10),
})

export const MobileStatsOutputSchema = z.object({
  totalListings: z.number().int(),
  totalPcListings: z.number().int(),
  totalReports: z.number().int(),
  totalGames: z.number().int(),
  totalDevices: z.number().int(),
  totalEmulators: z.number().int(),
  totalUsers: z.number().int(),
})

export const SearchSuggestionsOutputSchema = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    type: z.enum(['game', 'device', 'emulator']),
    subtitle: z.string().optional(),
  }),
)

export const GetUserVoteSchema = z.object({
  listingId: z.uuid(),
})

export const UpdateUserPreferencesSchema = z.object({
  defaultToUserDevices: z.boolean().optional(),
  defaultToUserSocs: z.boolean().optional(),
  bio: z.string().optional(),
  showNsfw: z.boolean().optional(),
})

export const AddDevicePreferenceSchema = z.object({
  deviceId: z.uuid(),
})

export const RemoveDevicePreferenceSchema = z.object({
  deviceId: z.uuid(),
})

export const BulkUpdateDevicePreferencesSchema = z.object({
  deviceIds: z.array(z.uuid()),
})

export const BulkUpdateSocPreferencesSchema = z.object({
  socIds: z.array(z.uuid()),
})

export const IsVerifiedDeveloperSchema = z.object({
  userId: z.uuid(),
  emulatorId: z.uuid(),
})

export const VerifyListingSchema = z.object({
  listingId: z.uuid(),
  notes: z.string().optional(),
})

export const GetListingVerificationsSchema = z.object({
  listingId: z.uuid(),
})

export const GetMyVerificationsSchema = z
  .object({
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    page: z.number().int().min(1).default(1),
  })
  .superRefine(refinePaginationOffset)

export const CreatePcListingSchema = CreatePcReportSchema.extend({
  gpuId: z.uuid().optional(),
  notes: z.string().max(5000).optional(),
  customFieldValues: ReportAnswersSchema.optional(),
})

export const UpdatePcListingSchema = UpdatePcReportSchema.extend({
  customFieldValues: ReportAnswersSchema.optional(),
})
  .partial({ performanceId: true, memorySize: true, os: true, osVersion: true })
  .strict()

export const GetPcPresetsSchema = z.object({
  limit: z.number().int().min(1).max(50).default(20),
})

export const CreatePcPresetSchema = z.object({
  name: z.string().min(1).max(50),
  cpuId: z.uuid(),
  gpuId: z.uuid().nullish(),
  memorySize: z.number().int().min(1).max(256),
  os: z.enum(PcOs),
  osVersion: z.string().min(1),
})

export const UpdatePcPresetSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(50).optional(),
  cpuId: z.uuid().optional(),
  gpuId: z.uuid().nullish(),
  memorySize: z.number().int().min(1).max(256).optional(),
  os: z.enum(PcOs).optional(),
  osVersion: z.string().min(1).optional(),
})

export const DeletePcPresetSchema = z.object({
  id: z.uuid(),
})

export const MobileAdminGetStatsSchema = z.object({}).optional()

export const MobileAdminGetPendingListingsSchema = z
  .object({
    search: z.string().max(MOBILE_SEARCH_QUERY_MAX_LENGTH).optional(),
    page: z
      .number()
      .int()
      .min(1)
      .default(1)
      .nullable()
      .transform((val) => val ?? 1),
    limit: z.number().int().min(1).max(100).default(20),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const MobileAdminApproveListingSchema = z.object({
  listingId: z.uuid(),
})

export const MobileAdminRejectListingSchema = z.object({
  listingId: z.uuid(),
  notes: z.string().min(1).max(500).optional(),
})

export const MobileAdminGetPendingGamesSchema = z
  .object({
    search: z.string().max(MOBILE_SEARCH_QUERY_MAX_LENGTH).optional(),
    page: z
      .number()
      .int()
      .min(1)
      .default(1)
      .nullable()
      .transform((val) => val ?? 1),
    limit: z.number().int().min(1).max(100).default(20),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const MobileAdminApproveGameSchema = z.object({
  gameId: z.uuid(),
})

export const MobileAdminRejectGameSchema = z.object({
  gameId: z.uuid(),
  notes: z.string().min(1).max(500).optional(),
})

export const MobileAdminStatsSchema = z.object({
  listings: ReportStatsSchema,
  games: ReportStatsSchema,
  reports: FlagStatsSchema,
  users: z.object({
    total: z.number().int().min(0),
    active: z.number().int().min(0),
    banned: z.number().int().min(0),
  }),
})

export const MobileAdminGetReportsSchema = z
  .object({
    status: z.enum(ReportStatus).optional(),
    page: z
      .number()
      .int()
      .min(1)
      .default(1)
      .nullable()
      .transform((val) => val ?? 1),
    limit: z.number().int().min(1).max(100).default(20),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const MobileAdminUpdateReportStatusSchema = z.object({
  reportId: z.uuid(),
  status: z.enum(ReportStatus),
  notes: z.string().min(1).max(500).optional(),
})

export const MobileAdminGetUserBansSchema = z
  .object({
    isActive: z.boolean().optional(),
    page: z
      .number()
      .int()
      .min(1)
      .default(1)
      .nullable()
      .transform((val) => val ?? 1),
    limit: z.number().int().min(1).max(100).default(20),
  })
  .superRefine(refinePaginationOffset)
  .prefault({})

export const MobileAdminCreateUserBanSchema = z.object({
  userId: z.uuid(),
  reason: z.string().min(1).max(500),
  expiresAt: z.iso.datetime().optional(),
})

export const MobileAdminUpdateUserBanSchema = z.object({
  banId: z.uuid(),
  isActive: z.boolean().optional(),
  expiresAt: z.iso.datetime().optional(),
})

export const MobileUserBanSchema = z.object({
  id: z.string(),
  userId: z.string(),
  bannedById: z.string().nullable(),
  reason: z.string(),
  notes: z.string().nullable(),
  isActive: z.boolean(),
  bannedAt: z.date(),
  expiresAt: z.date().nullable(),
  unbannedAt: z.date().nullable(),
  unbannedById: z.string().nullable(),
  votesNullified: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
  user: z.object({ id: z.string(), name: z.string().nullable(), email: z.string() }),
  bannedBy: z.object({ id: z.string(), name: z.string().nullable() }).nullable(),
})

export const MobileUserBanPageSchema = z.object({
  bans: z.array(MobileUserBanSchema),
  pagination: PaginationResultSchema,
})

export const GetDeviceCompatibilitySchema = z
  .object({
    deviceId: z.uuid().optional().describe('Device UUID to fetch compatibility data for'),
    deviceModelName: z
      .string()
      .max(MOBILE_DEVICE_MODEL_MAX_LENGTH)
      .optional()
      .describe('Device model name (e.g., "Pocket 5")'),
    deviceBrandName: z
      .string()
      .max(MOBILE_DEVICE_BRAND_MAX_LENGTH)
      .optional()
      .describe('Device brand name (e.g., "Retroid")'),
    systemIds: z
      .array(z.uuid())
      .max(MOBILE_SYSTEM_FILTER_LIMIT)
      .optional()
      .describe('Filter results to specific system IDs'),
    includeEmulatorBreakdown: z
      .boolean()
      .default(true)
      .describe('Include per-emulator compatibility scores'),
    minListingCount: z
      .number()
      .min(0)
      .max(CATALOG_MIN_LISTING_COUNT_MAX)
      .default(1)
      .describe('Minimum number of handheld reports required to include a system'),
  })
  .refine((data) => data.deviceId || (data.deviceModelName && data.deviceBrandName), {
    error: 'Either deviceId or both deviceModelName and deviceBrandName must be provided',
  })
  .describe('Fetch device compatibility scores aggregated by system')

const EmulatorCompatibilitySchema = z.object({
  id: z.uuid().describe('Emulator UUID'),
  name: z.string().describe('Emulator name'),
  key: z.string().describe('Emulator key identifier'),
  emulatorLogo: z.string().nullable().describe('Emulator logo filename'),
  listingCount: z.number().describe('Number of handheld reports for this emulator'),
  avgCompatibilityScore: z.number().min(0).max(100).describe('Average compatibility score (0-100)'),
  avgPerformanceRank: z.number().describe('Average performance rank (1=best, 8=worst)'),
  avgSuccessRate: z
    .number()
    .nullable()
    .describe('Average success rate from community votes (0-1), null if no votes'),
  developerVerifiedCount: z.number().describe('Count of developer-verified handheld reports'),
})

const SystemCompatibilitySchema = z.object({
  id: z.uuid().describe('System UUID'),
  name: z.string().describe('System name (e.g., "Nintendo Switch")'),
  key: z.string().describe('System key identifier (e.g., "nintendo_switch")'),
  compatibilityScore: z
    .number()
    .min(0)
    .max(100)
    .describe('Overall compatibility score for this system (0-100)'),
  confidence: z
    .enum(['low', 'medium', 'high'])
    .describe('Confidence level based on data quantity and quality'),
  dataSource: z
    .enum(['device', 'soc'])
    .describe('Indicates if score is based on device-specific data or SoC fallback data'),
  dataSourceInfo: z
    .object({
      deviceListingCount: z
        .number()
        .describe('Number of handheld reports from this specific device'),
      socListingCount: z
        .number()
        .describe('Number of handheld reports from SoC fallback (other devices)'),
      otherDevicesUsed: z.number().describe('Number of other devices that contributed SoC data'),
    })
    .optional()
    .describe('Detailed breakdown of data sources used for scoring'),
  metrics: z.object({
    totalListings: z.number().describe('Total number of approved handheld reports'),
    uniqueGames: z.number().describe('Number of unique games tested'),
    avgPerformanceRank: z.number().describe('Average performance rank across all handheld reports'),
    avgSuccessRate: z
      .number()
      .nullable()
      .describe('Average success rate from votes, null if no votes'),
    developerVerifiedCount: z.number().describe('Number of developer-verified handheld reports'),
    totalVotes: z.number().describe('Total community votes'),
    authoredByDeveloperCount: z
      .number()
      .describe('Handheld reports created by verified developers for this emulator'),
  }),
  emulators: z.array(EmulatorCompatibilitySchema).describe('Per-emulator compatibility breakdown'),
  lastUpdated: z.date().describe('Most recent handheld report timestamp'),
})

export const DeviceCompatibilityResponseSchema = z.object({
  device: z.object({
    id: z.uuid().describe('Device UUID'),
    modelName: z.string().describe('Device model name'),
    brandName: z.string().describe('Device brand name'),
    socId: z.uuid().nullable().describe('System-on-Chip UUID'),
    socName: z.string().nullable().describe('System-on-Chip name'),
    socManufacturer: z.string().nullable().describe('System-on-Chip manufacturer'),
  }),
  systems: z.array(SystemCompatibilitySchema).describe('System compatibility data'),
  generatedAt: z.date().describe('Timestamp when this data was generated'),
  cacheExpiresIn: z.number().describe('Seconds until cache expires'),
})

export type DeviceCompatibilityResponse = z.infer<typeof DeviceCompatibilityResponseSchema>
export type SystemCompatibility = z.infer<typeof SystemCompatibilitySchema>
export type EmulatorCompatibility = z.infer<typeof EmulatorCompatibilitySchema>
