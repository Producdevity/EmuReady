import { ConnectionsRepository } from '@/features/social/server/connections.repository'
import { FeedRepository } from '@/features/social/server/feed.repository'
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
  RemoveFriendSchema,
  RespondFriendRequestSchema,
  SendFriendRequestSchema,
  UnblockUserSchema,
  UnfollowUserSchema,
} from '@/schemas/social'
import { createSocialService } from '@/server/api/social-composition'
import { createTRPCRouter, protectedProcedure, publicProcedure } from '@/server/api/trpc'
import { assertNotShadowBanned } from '@/server/policies/shadow-ban.policy'
import { SocialRepository } from '@/server/repositories/social.repository'

export const socialRouter = createTRPCRouter({
  follow: protectedProcedure
    .input(FollowUserSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await assertNotShadowBanned(ctx.prisma, ctx.session.user.id)
      const repo = new SocialRepository(ctx.prisma)
      await repo.follow(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  unfollow: protectedProcedure
    .input(UnfollowUserSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      await repo.unfollow(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  removeFollower: protectedProcedure
    .input(RemoveFollowerSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      await repo.removeFollower(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  getFollowers: publicProcedure
    .input(GetFollowersSchema)
    .output(FollowersOutputSchema)
    .query(({ ctx, input }) => createSocialService(ctx.prisma).followers(input, ctx.session?.user)),

  getFollowing: publicProcedure
    .input(GetFollowingSchema)
    .output(FollowingOutputSchema)
    .query(({ ctx, input }) => createSocialService(ctx.prisma).following(input, ctx.session?.user)),

  isFollowing: publicProcedure
    .input(FollowUserSchema)
    .output(IsFollowingOutputSchema)
    .query(async ({ ctx, input }) => {
      if (!ctx.session?.user?.id) return { isFollowing: false }
      const repo = new SocialRepository(ctx.prisma)
      return { isFollowing: await repo.isFollowing(ctx.session.user.id, input.userId) }
    }),

  getFollowCounts: publicProcedure
    .input(FollowUserSchema)
    .output(FollowCountsOutputSchema)
    .query(({ ctx, input }) =>
      createSocialService(ctx.prisma).followCounts(input.userId, ctx.session?.user),
    ),

  getBulkFollowStatuses: publicProcedure
    .input(GetBulkFollowStatusesSchema)
    .output(BulkFollowStatusesOutputSchema)
    .query(async ({ ctx, input }) => {
      if (!ctx.session?.user?.id) return { statuses: {} }
      const repo = new SocialRepository(ctx.prisma)
      const statuses = await repo.getBulkFollowStatuses(ctx.session.user.id, input.userIds)
      return { statuses }
    }),

  sendFriendRequest: protectedProcedure
    .input(SendFriendRequestSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await assertNotShadowBanned(ctx.prisma, ctx.session.user.id)
      const repo = new SocialRepository(ctx.prisma)
      await repo.sendFriendRequest(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  respondFriendRequest: protectedProcedure
    .input(RespondFriendRequestSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await assertNotShadowBanned(ctx.prisma, ctx.session.user.id)
      const repo = new SocialRepository(ctx.prisma)
      await repo.respondFriendRequest(ctx.session.user.id, input.requestId, input.accept)
      return createMutationSuccess()
    }),

  removeFriend: protectedProcedure
    .input(RemoveFriendSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new ConnectionsRepository(ctx.prisma)
      await repo.removeFriend(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  getFriendRequests: protectedProcedure
    .input(GetFriendRequestsSchema)
    .output(FriendRequestsOutputSchema)
    .query(({ ctx, input }) =>
      new ConnectionsRepository(ctx.prisma).friendshipRequests(ctx.session.user, input),
    ),

  getFriends: protectedProcedure
    .input(GetFriendsSchema)
    .output(FriendsOutputSchema)
    .query(({ ctx, input }) =>
      createSocialService(ctx.prisma).friendships(ctx.session.user, input),
    ),

  getRelationshipStatus: publicProcedure
    .input(FollowUserSchema)
    .output(RelationshipStatusOutputSchema)
    .query(async ({ ctx, input }) => {
      if (!ctx.session?.user?.id) {
        return { isFriend: false, pendingRequest: null }
      }
      const repo = new SocialRepository(ctx.prisma)
      return repo.getRelationshipStatus(ctx.session.user.id, input.userId)
    }),

  blockUser: protectedProcedure
    .input(BlockUserSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await createUserBlockService(ctx.prisma).block(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  unblockUser: protectedProcedure
    .input(UnblockUserSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      await createUserBlockService(ctx.prisma).unblock(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  getBlockedUsers: protectedProcedure
    .input(GetBlockedUsersSchema)
    .output(BlockedUsersOutputSchema)
    .query(({ ctx, input }) =>
      createUserBlockService(ctx.prisma).list(ctx.session.user.id, {
        page: input.page,
        limit: input.limit,
        search: input.search,
      }),
    ),

  getActivityFeed: protectedProcedure
    .input(GetActivityFeedSchema)
    .output(ActivityFeedOutputSchema)
    .query(({ ctx, input }) => new FeedRepository(ctx.prisma).feed(ctx.session.user, input)),
})
