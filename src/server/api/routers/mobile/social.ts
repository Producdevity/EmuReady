import { ConnectionsRepository } from '@/features/social/server/connections.repository'
import { FeedRepository } from '@/features/social/server/feed.repository'
import {
  FollowListSchema,
  OwnFriendRequestsOutputSchema,
  OwnFriendsOutputSchema,
  PeoplePageSchema,
  ReportFeedOutputSchema,
  ReportFeedSchema,
  SocialProfileSchema,
} from '@/features/social/shared/social.schemas'
import { createUserBlockService } from '@/features/user-blocks/server/user-block.service'
import { BlockedUsersOutputSchema } from '@/features/user-blocks/shared/user-block-output.schemas'
import { createMutationSuccess, MutationSuccessSchema } from '@/schemas/common'
import {
  ActivityFeedOutputSchema,
  BlockUserSchema,
  BulkFollowStatusesOutputSchema,
  FollowCountsOutputSchema,
  FollowersOutputSchema,
  FollowingOutputSchema,
  FollowUserSchema,
  FriendRequestsOutputSchema,
  FriendsOutputSchema,
  GetActivityFeedSchema,
  GetBlockedUsersSchema,
  GetBulkFollowStatusesSchema,
  GetFollowersSchema,
  GetFollowingSchema,
  GetFriendRequestsSchema,
  GetFriendsSchema,
  IsFollowingOutputSchema,
  RelationshipStatusOutputSchema,
  RemoveFollowerSchema,
  RespondFriendRequestSchema,
  SendFriendRequestSchema,
  UnblockUserSchema,
  UnfollowUserSchema,
} from '@/schemas/social'
import {
  createMobileTRPCRouter,
  mobileProtectedProcedure,
  mobilePublicProcedure,
} from '@/server/api/mobileContext'
import { createSocialService } from '@/server/api/social-composition'
import { assertNotShadowBanned } from '@/server/policies/shadow-ban.policy'
import { SocialRepository } from '@/server/repositories/social.repository'

export const mobileSocialRouter = createMobileTRPCRouter({
  follow: mobileProtectedProcedure
    .input(FollowUserSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await assertNotShadowBanned(ctx.prisma, ctx.session.user.id)
      const repo = new SocialRepository(ctx.prisma)
      await repo.follow(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  unfollow: mobileProtectedProcedure
    .input(UnfollowUserSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      await repo.unfollow(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  removeFollower: mobileProtectedProcedure
    .input(RemoveFollowerSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      await repo.removeFollower(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  getFollowers: mobilePublicProcedure
    .input(GetFollowersSchema)
    .output(FollowersOutputSchema)
    .query(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      return repo.getFollowers(
        input.userId,
        input.page,
        input.limit,
        {
          requestingUserId: ctx.viewerId ?? undefined,
          requestingUserRole: ctx.session?.user?.role,
        },
        input.search,
      )
    }),

  getFollowing: mobilePublicProcedure
    .input(GetFollowingSchema)
    .output(FollowingOutputSchema)
    .query(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      return repo.getFollowing(
        input.userId,
        input.page,
        input.limit,
        {
          requestingUserId: ctx.viewerId ?? undefined,
          requestingUserRole: ctx.session?.user?.role,
        },
        input.search,
      )
    }),

  isFollowing: mobilePublicProcedure
    .input(FollowUserSchema)
    .output(IsFollowingOutputSchema)
    .query(async ({ ctx, input }) => {
      if (!ctx.session?.user?.id) return { isFollowing: false }
      const repo = new SocialRepository(ctx.prisma)
      return { isFollowing: await repo.isFollowing(ctx.session.user.id, input.userId) }
    }),

  getFollowCounts: mobilePublicProcedure
    .input(FollowUserSchema)
    .output(FollowCountsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      return repo.getFollowCounts(input.userId)
    }),

  getBulkFollowStatuses: mobilePublicProcedure
    .input(GetBulkFollowStatusesSchema)
    .output(BulkFollowStatusesOutputSchema)
    .query(async ({ ctx, input }) => {
      if (!ctx.session?.user?.id) return { statuses: {} }
      const repo = new SocialRepository(ctx.prisma)
      const statuses = await repo.getBulkFollowStatuses(ctx.session.user.id, input.userIds)
      return { statuses }
    }),

  sendFriendRequest: mobileProtectedProcedure
    .input(SendFriendRequestSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await assertNotShadowBanned(ctx.prisma, ctx.session.user.id)
      const repo = new SocialRepository(ctx.prisma)
      await repo.sendFriendRequest(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  respondFriendRequest: mobileProtectedProcedure
    .input(RespondFriendRequestSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      await repo.respondFriendRequest(ctx.session.user.id, input.requestId, input.accept)
      return createMutationSuccess()
    }),

  getFriendRequests: mobileProtectedProcedure
    .input(GetFriendRequestsSchema)
    .output(FriendRequestsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      return repo.getFriendRequests(ctx.session.user.id, input.direction, input.page, input.limit)
    }),

  getFriends: mobileProtectedProcedure
    .input(GetFriendsSchema)
    .output(FriendsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      return repo.getFriends(
        input.userId,
        input.page,
        input.limit,
        {
          requestingUserId: ctx.session.user.id,
          requestingUserRole: ctx.session.user.role,
        },
        input.search,
      )
    }),

  getRelationshipStatus: mobilePublicProcedure
    .input(FollowUserSchema)
    .output(RelationshipStatusOutputSchema)
    .query(async ({ ctx, input }) => {
      if (!ctx.session?.user?.id) {
        return { isFriend: false, pendingRequest: null }
      }
      const repo = new SocialRepository(ctx.prisma)
      return repo.getRelationshipStatus(ctx.session.user.id, input.userId)
    }),

  blockUser: mobileProtectedProcedure
    .input(BlockUserSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await createUserBlockService(ctx.prisma).block(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  unblockUser: mobileProtectedProcedure
    .input(UnblockUserSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await createUserBlockService(ctx.prisma).unblock(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  getBlockedUsers: mobileProtectedProcedure
    .input(GetBlockedUsersSchema)
    .output(BlockedUsersOutputSchema)
    .query(({ ctx, input }) =>
      createUserBlockService(ctx.prisma).list(ctx.session.user.id, {
        page: input.page,
        limit: input.limit,
        search: input.search,
      }),
    ),

  getActivityFeed: mobileProtectedProcedure
    .input(GetActivityFeedSchema)
    .output(ActivityFeedOutputSchema)
    .query(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      return repo.getActivityFeed(ctx.session.user.id, input.page, input.limit, {
        scope: input.scope,
        type: input.type,
      })
    }),

  profile: mobilePublicProcedure
    .input(FollowUserSchema)
    .output(SocialProfileSchema)
    .query(({ ctx, input }) =>
      createSocialService(ctx.prisma).profile(input.userId, ctx.session?.user),
    ),

  followers: mobilePublicProcedure
    .input(GetFollowersSchema)
    .output(FollowListSchema)
    .query(({ ctx, input }) =>
      createSocialService(ctx.prisma).followList('followers', input, ctx.session?.user),
    ),

  following: mobilePublicProcedure
    .input(GetFollowingSchema)
    .output(FollowListSchema)
    .query(({ ctx, input }) =>
      createSocialService(ctx.prisma).followList('following', input, ctx.session?.user),
    ),

  friends: mobileProtectedProcedure
    .input(PeoplePageSchema)
    .output(OwnFriendsOutputSchema)
    .query(({ ctx, input }) =>
      new ConnectionsRepository(ctx.prisma).friends(ctx.session.user, input),
    ),

  friendRequests: mobileProtectedProcedure
    .input(GetFriendRequestsSchema)
    .output(OwnFriendRequestsOutputSchema)
    .query(({ ctx, input }) =>
      new ConnectionsRepository(ctx.prisma).friendRequests(ctx.session.user, input),
    ),

  feed: mobileProtectedProcedure
    .input(ReportFeedSchema)
    .output(ReportFeedOutputSchema)
    .query(({ ctx, input }) => new FeedRepository(ctx.prisma).feed(ctx.session.user, input)),
})
