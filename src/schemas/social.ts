import * as z from 'zod'
import { PAGINATION } from '@/data/constants'
import { PublicAuthorSchema } from '@/schemas/common'
import {
  PaginationResultSchema,
  getPaginationOffset,
  refinePaginationOffset,
} from '@/schemas/pagination'
import { Role } from '@orm'

export const FollowUserSchema = z.object({
  userId: z.uuid(),
})

export const UnfollowUserSchema = z.object({
  userId: z.uuid(),
})

export const RemoveFollowerSchema = z.object({
  userId: z.uuid(),
})

export const GetFollowersSchema = z
  .object({
    userId: z.uuid(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    search: z.string().max(100).optional(),
  })
  .superRefine(refinePaginationOffset)

export const GetFollowingSchema = z
  .object({
    userId: z.uuid(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    search: z.string().max(100).optional(),
  })
  .superRefine(refinePaginationOffset)

export const SendFriendRequestSchema = z.object({
  userId: z.uuid(),
})

export const RespondFriendRequestSchema = z.object({
  requestId: z.uuid(),
  accept: z.boolean(),
})

export const RemoveFriendSchema = z.object({
  userId: z.uuid(),
})

export const GetFriendRequestsSchema = z
  .object({
    direction: z.enum(['sent', 'received']),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
  })
  .superRefine(refinePaginationOffset)

export const GetFriendsSchema = z
  .object({
    userId: z.uuid(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    search: z.string().max(100).optional(),
  })
  .superRefine(refinePaginationOffset)

export const BlockUserSchema = z.object({
  userId: z.uuid(),
})

export const UnblockUserSchema = z.object({
  userId: z.uuid(),
})

export const GetActivityFeedSchema = z
  .object({
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(50).default(20),
    scope: z.enum(['following', 'community']).default('following'),
    type: z.enum(['all', 'listing', 'pcListing']).default('all'),
    isOwnHardware: z.boolean().default(false),
  })
  .refine((input) => Number.isSafeInteger(getPaginationOffset(input) + input.limit), {
    error: 'Pagination fetch count exceeds the supported range',
    path: ['page'],
  })

export const GetBulkFollowStatusesSchema = z.object({
  userIds: z.array(z.uuid()).min(1).max(50),
})

export const GetBlockedUsersSchema = z
  .object({
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(PAGINATION.MAX_LIMIT).default(PAGINATION.DEFAULT_LIMIT),
    search: z.string().max(100).optional(),
  })
  .superRefine(refinePaginationOffset)

const SocialUserSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  profileImage: z.string().nullable(),
  role: z.enum(Role),
  trustScore: z.number().int(),
})

const HiddenListSchema = z.object({ visibility: z.literal('hidden') })

export const FollowersOutputSchema = z.discriminatedUnion('visibility', [
  HiddenListSchema,
  z.object({
    visibility: z.literal('visible'),
    items: z.array(z.object({ id: z.string(), createdAt: z.date(), follower: SocialUserSchema })),
    pagination: PaginationResultSchema,
  }),
])

export const FollowingOutputSchema = z.discriminatedUnion('visibility', [
  HiddenListSchema,
  z.object({
    visibility: z.literal('visible'),
    items: z.array(z.object({ id: z.string(), createdAt: z.date(), following: SocialUserSchema })),
    pagination: PaginationResultSchema,
  }),
])

export const IsFollowingOutputSchema = z.object({ isFollowing: z.boolean() })

export const FollowCountsOutputSchema = z.object({
  followersCount: z.number().int().nonnegative().nullable(),
  followingCount: z.number().int().nonnegative().nullable(),
})

export const BulkFollowStatusesOutputSchema = z.object({
  statuses: z.record(z.string(), z.boolean()),
})

export const RelationshipStatusOutputSchema = z.object({
  isFriend: z.boolean(),
  pendingRequest: z.object({ id: z.string(), direction: z.enum(['sent', 'received']) }).nullable(),
})

const FriendshipListOutputSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      createdAt: z.date(),
      sender: SocialUserSchema,
      receiver: SocialUserSchema,
    }),
  ),
  pagination: PaginationResultSchema,
})

export const FriendRequestsOutputSchema = FriendshipListOutputSchema
export const FriendsOutputSchema = FriendshipListOutputSchema

const FeedGameSchema = z.object({
  title: z.string(),
  imageUrl: z.string().nullable(),
  boxartUrl: z.string().nullable(),
  bannerUrl: z.string().nullable(),
  system: z.object({ id: z.string(), name: z.string(), key: z.string().nullable() }),
})

const FeedReportBaseSchema = z.object({
  id: z.string(),
  createdAt: z.date(),
  author: PublicAuthorSchema.nullable(),
  game: FeedGameSchema,
  emulator: z.object({ name: z.string() }),
  performance: z.object({
    label: z.string(),
    rank: z.number().int(),
    description: z.string().nullable(),
  }),
})

const FeedHardwareSchema = z.object({
  modelName: z.string(),
  brand: z.object({ name: z.string() }),
})

export const ActivityFeedOutputSchema = z.object({
  items: z.array(
    z.discriminatedUnion('type', [
      z.object({
        type: z.literal('listing'),
        data: FeedReportBaseSchema.extend({
          device: FeedHardwareSchema.extend({ id: z.string(), socId: z.string().nullable() }),
        }),
      }),
      z.object({
        type: z.literal('pcListing'),
        data: FeedReportBaseSchema.extend({
          cpu: FeedHardwareSchema,
          gpu: FeedHardwareSchema.nullable(),
        }),
      }),
    ]),
  ),
  pagination: PaginationResultSchema,
})
