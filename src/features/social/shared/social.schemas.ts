import { z } from 'zod'
import { PublicAuthorSchema } from '@/schemas/common'
import { PaginationResultSchema } from '@/schemas/pagination'
import {
  ActivityFeedOutputSchema,
  FollowCountsOutputSchema,
  GetActivityFeedSchema,
  GetBlockedUsersSchema,
} from '@/schemas/social'

export const PeoplePageSchema = GetBlockedUsersSchema.prefault({})
export const ReportFeedSchema = GetActivityFeedSchema.prefault({})

export const FollowListSchema = z.discriminatedUnion('visibility', [
  z.object({ visibility: z.literal('hidden') }),
  z.object({
    visibility: z.literal('visible'),
    items: z.array(PublicAuthorSchema.extend({ isFollowing: z.boolean(), canFollow: z.boolean() })),
    pagination: PaginationResultSchema,
  }),
])

export const SocialProfileSchema = FollowCountsOutputSchema.extend({
  canFollow: z.boolean(),
  canSendFriendRequest: z.boolean(),
  followersVisible: z.boolean(),
  followingVisible: z.boolean(),
  isFollowing: z.boolean(),
  friendStatus: z
    .discriminatedUnion('status', [
      z.object({ status: z.literal('none') }),
      z.object({ status: z.literal('sent') }),
      z.object({ status: z.literal('received'), requestId: z.uuid() }),
      z.object({ status: z.literal('friends') }),
    ])
    .optional(),
})

export const OwnFriendsOutputSchema = z.object({
  items: z.array(PublicAuthorSchema),
  pagination: PaginationResultSchema,
})

export const OwnFriendRequestsOutputSchema = z.object({
  items: z.array(z.object({ id: z.uuid(), createdAt: z.date(), user: PublicAuthorSchema })),
  pagination: PaginationResultSchema,
})

const [handheld, pc] = ActivityFeedOutputSchema.shape.items.element.options
const { game, performance } = handheld.shape.data.shape
const preview = {
  game: game
    .omit({ imageUrl: true, boxartUrl: true, bannerUrl: true })
    .extend({ id: z.uuid(), system: game.shape.system.omit({ id: true }) }),
  performance: performance.omit({ description: true }),
}

export const ReportFeedOutputSchema = z.object({
  items: z.array(
    z.discriminatedUnion('type', [
      handheld.extend({
        data: handheld.shape.data.extend({
          ...preview,
          device: handheld.shape.data.shape.device.omit({ id: true, socId: true }),
        }),
      }),
      pc.extend({ data: pc.shape.data.extend(preview) }),
    ]),
  ),
  pagination: PaginationResultSchema,
})
