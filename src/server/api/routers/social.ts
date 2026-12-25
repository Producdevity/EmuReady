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
    .query(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      return repo.getFollowers(
        input.userId,
        input.page,
        input.limit,
        {
          requestingUserId: ctx.session?.user?.id,
          requestingUserRole: ctx.session?.user?.role,
        },
        input.search,
      )
    }),

  getFollowing: publicProcedure
    .input(GetFollowingSchema)
    .output(FollowingOutputSchema)
    .query(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      return repo.getFollowing(
        input.userId,
        input.page,
        input.limit,
        {
          requestingUserId: ctx.session?.user?.id,
          requestingUserRole: ctx.session?.user?.role,
        },
        input.search,
      )
    }),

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
    .query(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      return repo.getFollowCounts(input.userId)
    }),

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
      const repo = new SocialRepository(ctx.prisma)
      await repo.respondFriendRequest(ctx.session.user.id, input.requestId, input.accept)
      return createMutationSuccess()
    }),

  removeFriend: protectedProcedure
    .input(RemoveFriendSchema)
    .output(MutationSuccessSchema)
    .mutation(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      await repo.removeFriend(ctx.session.user.id, input.userId)
      return createMutationSuccess()
    }),

  getFriendRequests: protectedProcedure
    .input(GetFriendRequestsSchema)
    .output(FriendRequestsOutputSchema)
    .query(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      return repo.getFriendRequests(ctx.session.user.id, input.direction, input.page, input.limit)
    }),

  getFriends: protectedProcedure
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
    .query(async ({ ctx, input }) => {
      const repo = new SocialRepository(ctx.prisma)
      return repo.getActivityFeed(ctx.session.user.id, input.page, input.limit, {
        scope: input.scope,
        type: input.type,
        isOwnHardware: input.isOwnHardware,
      })
    }),
})
