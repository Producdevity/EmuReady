import { ResourceError } from '@/lib/errors'
import { socialIncludes } from '@/server/persistence/social.prisma'
import { assertNotShadowBanned } from '@/server/policies/shadow-ban.policy'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { TIME_CONSTANTS } from '@/utils/time'
import { RelationshipStatus, RelationshipType } from '@orm'
import { Prisma } from '@orm/client'
import { BaseRepository } from './base.repository'

export class SocialRepository extends BaseRepository {
  private readonly blocks = new UserBlockRepository(this.prisma)

  async follow(currentUserId: string, targetUserId: string) {
    if (currentUserId === targetUserId) {
      throw ResourceError.social.cannotFollowSelf()
    }

    await this.assertNotBlocked(currentUserId, targetUserId)

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, settings: { select: { allowFollows: true } } },
    })
    if (!target) throw ResourceError.user.notFound()
    if (!(target.settings?.allowFollows ?? true)) throw ResourceError.social.followsDisabled()

    return this.handleDatabaseOperation(
      () =>
        this.prisma.userFollow.upsert({
          where: {
            followerId_followingId: {
              followerId: currentUserId,
              followingId: targetUserId,
            },
          },
          create: { followerId: currentUserId, followingId: targetUserId },
          update: {},
        }),
      'UserFollow',
    )
  }

  async unfollow(currentUserId: string, targetUserId: string) {
    return this.handleDatabaseOperation(
      () =>
        this.prisma.userFollow.deleteMany({
          where: {
            followerId: currentUserId,
            followingId: targetUserId,
          },
        }),
      'UserFollow',
    )
  }

  async removeFollower(currentUserId: string, followerId: string) {
    return this.handleDatabaseOperation(
      () =>
        this.prisma.userFollow.deleteMany({
          where: {
            followerId: followerId,
            followingId: currentUserId,
          },
        }),
      'UserFollow',
    )
  }

  async isFollowing(currentUserId: string, targetUserId: string): Promise<boolean> {
    const follow = await this.prisma.userFollow.findUnique({
      where: {
        followerId_followingId: {
          followerId: currentUserId,
          followingId: targetUserId,
        },
      },
      select: { id: true },
    })

    return Boolean(follow)
  }

  async getBulkFollowStatuses(
    currentUserId: string,
    targetUserIds: string[],
  ): Promise<Record<string, boolean>> {
    const follows = await this.prisma.userFollow.findMany({
      where: {
        followerId: currentUserId,
        followingId: { in: targetUserIds },
      },
      select: { followingId: true },
    })

    const followSet = new Set(follows.map((f) => f.followingId))
    const statuses: Record<string, boolean> = {}
    for (const id of targetUserIds) {
      statuses[id] = followSet.has(id)
    }
    return statuses
  }

  async sendFriendRequest(currentUserId: string, targetUserId: string) {
    if (currentUserId === targetUserId) {
      throw ResourceError.social.cannotFriendSelf()
    }

    await this.assertNotBlocked(currentUserId, targetUserId)

    const target = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, settings: { select: { allowFriendRequests: true } } },
    })
    if (!target) throw ResourceError.user.notFound()
    if (!(target.settings?.allowFriendRequests ?? true))
      throw ResourceError.social.friendRequestsDisabled()

    const existing = await this.prisma.userRelationship.findFirst({
      where: {
        type: RelationshipType.FRIEND,
        OR: [
          { senderId: currentUserId, receiverId: targetUserId },
          { senderId: targetUserId, receiverId: currentUserId },
        ],
        status: { in: [RelationshipStatus.PENDING, RelationshipStatus.ACCEPTED] },
      },
      select: { id: true, status: true },
    })

    if (existing) {
      if (existing.status === RelationshipStatus.ACCEPTED) {
        throw ResourceError.social.alreadyFriends()
      }
      throw ResourceError.social.friendRequestPending()
    }

    return this.handleDatabaseOperation(
      () =>
        this.prisma.userRelationship.create({
          data: {
            senderId: currentUserId,
            receiverId: targetUserId,
            type: RelationshipType.FRIEND,
            status: RelationshipStatus.PENDING,
          },
        }),
      'UserRelationship',
    )
  }

  async respondFriendRequest(currentUserId: string, requestId: string, accept: boolean) {
    await assertNotShadowBanned(this.prisma, currentUserId)
    const request = await this.prisma.userRelationship.findUnique({
      where: { id: requestId },
      select: { id: true, senderId: true, receiverId: true, status: true },
    })

    if (!request) throw ResourceError.social.friendRequestNotFound()

    if (request.receiverId !== currentUserId) {
      throw ResourceError.social.canOnlyRespondToOwnRequests()
    }

    if (request.status !== RelationshipStatus.PENDING) {
      throw ResourceError.social.requestAlreadyResponded()
    }

    await this.assertNotBlocked(request.senderId, currentUserId)

    return this.handleDatabaseOperation(
      () =>
        this.prisma.userRelationship.update({
          where: { id: requestId },
          data: {
            status: accept ? RelationshipStatus.ACCEPTED : RelationshipStatus.DECLINED,
          },
        }),
      'UserRelationship',
    )
  }

  async getRelationshipStatus(currentUserId: string, targetUserId: string) {
    const relationship = await this.prisma.userRelationship.findFirst({
      where: {
        type: RelationshipType.FRIEND,
        OR: [
          { senderId: currentUserId, receiverId: targetUserId },
          { senderId: targetUserId, receiverId: currentUserId },
        ],
        status: { in: [RelationshipStatus.PENDING, RelationshipStatus.ACCEPTED] },
      },
      select: { id: true, status: true, senderId: true },
    })

    if (!relationship) return { isFriend: false, pendingRequest: null }

    if (relationship.status === RelationshipStatus.ACCEPTED) {
      return { isFriend: true, pendingRequest: null }
    }

    return {
      isFriend: false,
      pendingRequest: {
        id: relationship.id,
        direction:
          relationship.senderId === currentUserId ? ('sent' as const) : ('received' as const),
      },
    }
  }

  async adminGetSocialOverview(userId: string) {
    const now = Date.now()
    const last24h = new Date(now - TIME_CONSTANTS.ONE_DAY)
    const last7d = new Date(now - TIME_CONSTANTS.ONE_WEEK)

    const [
      followersCount,
      followingCount,
      friendsCount,
      blockCounts,
      pendingSentCount,
      pendingReceivedCount,
      followsSentLast24h,
      followsSentLast7d,
      followsReceivedLast24h,
      followsReceivedLast7d,
      friendRequestsSentLast24h,
      friendRequestsSentLast7d,
    ] = await Promise.all([
      this.prisma.userFollow.count({ where: { followingId: userId } }),
      this.prisma.userFollow.count({ where: { followerId: userId } }),
      this.prisma.userRelationship.count({
        where: {
          type: RelationshipType.FRIEND,
          status: RelationshipStatus.ACCEPTED,
          OR: [{ senderId: userId }, { receiverId: userId }],
        },
      }),
      this.blocks.counts(userId),
      this.prisma.userRelationship.count({
        where: {
          senderId: userId,
          type: RelationshipType.FRIEND,
          status: RelationshipStatus.PENDING,
        },
      }),
      this.prisma.userRelationship.count({
        where: {
          receiverId: userId,
          type: RelationshipType.FRIEND,
          status: RelationshipStatus.PENDING,
        },
      }),
      this.prisma.userFollow.count({
        where: { followerId: userId, createdAt: { gte: last24h } },
      }),
      this.prisma.userFollow.count({
        where: { followerId: userId, createdAt: { gte: last7d } },
      }),
      this.prisma.userFollow.count({
        where: { followingId: userId, createdAt: { gte: last24h } },
      }),
      this.prisma.userFollow.count({
        where: { followingId: userId, createdAt: { gte: last7d } },
      }),
      this.prisma.userRelationship.count({
        where: {
          senderId: userId,
          type: RelationshipType.FRIEND,
          status: RelationshipStatus.PENDING,
          createdAt: { gte: last24h },
        },
      }),
      this.prisma.userRelationship.count({
        where: {
          senderId: userId,
          type: RelationshipType.FRIEND,
          status: RelationshipStatus.PENDING,
          createdAt: { gte: last7d },
        },
      }),
    ])

    return {
      counts: {
        followers: followersCount,
        following: followingCount,
        friends: friendsCount,
        blocking: blockCounts.blocking,
        blockedBy: blockCounts.blockedBy,
        pendingFriendRequestsSent: pendingSentCount,
        pendingFriendRequestsReceived: pendingReceivedCount,
      },
      rateIndicators: {
        followsSentLast24h,
        followsSentLast7d,
        followsReceivedLast24h,
        followsReceivedLast7d,
        friendRequestsSentLast24h,
        friendRequestsSentLast7d,
      },
    }
  }

  async adminGetSocialList(
    userId: string,
    section: 'followers' | 'following' | 'friends' | 'blocked',
    page: number,
    limit: number,
    search?: string,
  ) {
    const pagination = resolvePagination({ page, limit })
    const nameFilter = search
      ? { name: { contains: search, mode: this.mode } as Prisma.StringFilter }
      : undefined

    switch (section) {
      case 'followers': {
        const where: Prisma.UserFollowWhereInput = {
          followingId: userId,
          ...(nameFilter ? { follower: nameFilter } : {}),
        }
        const [items, total] = await Promise.all([
          this.prisma.userFollow.findMany({
            where,
            select: socialIncludes.followerWithUser,
            orderBy: { createdAt: Prisma.SortOrder.desc },
            skip: pagination.skip,
            take: pagination.take,
          }),
          this.prisma.userFollow.count({ where }),
        ])
        return {
          items: items.map((i) => ({ id: i.id, user: i.follower, date: i.createdAt })),
          pagination: paginationResult(total, pagination),
        }
      }
      case 'following': {
        const where: Prisma.UserFollowWhereInput = {
          followerId: userId,
          ...(nameFilter ? { following: nameFilter } : {}),
        }
        const [items, total] = await Promise.all([
          this.prisma.userFollow.findMany({
            where,
            select: socialIncludes.followingWithUser,
            orderBy: { createdAt: Prisma.SortOrder.desc },
            skip: pagination.skip,
            take: pagination.take,
          }),
          this.prisma.userFollow.count({ where }),
        ])
        return {
          items: items.map((i) => ({ id: i.id, user: i.following, date: i.createdAt })),
          pagination: paginationResult(total, pagination),
        }
      }
      case 'friends': {
        const where: Prisma.UserRelationshipWhereInput = {
          type: RelationshipType.FRIEND,
          status: RelationshipStatus.ACCEPTED,
          OR: [
            { senderId: userId, ...(nameFilter ? { receiver: nameFilter } : {}) },
            { receiverId: userId, ...(nameFilter ? { sender: nameFilter } : {}) },
          ],
        }
        const [items, total] = await Promise.all([
          this.prisma.userRelationship.findMany({
            where,
            select: socialIncludes.relationshipWithUsers,
            orderBy: { createdAt: Prisma.SortOrder.desc },
            skip: pagination.skip,
            take: pagination.take,
          }),
          this.prisma.userRelationship.count({ where }),
        ])
        return {
          items: items.map((i) => ({
            id: i.id,
            user: i.sender.id === userId ? i.receiver : i.sender,
            date: i.createdAt,
          })),
          pagination: paginationResult(total, pagination),
        }
      }
      case 'blocked': {
        const result = await this.blocks.listBlocked(userId, { page, limit, search })
        return {
          items: result.items.map((i) => ({ id: i.id, user: i.receiver, date: i.createdAt })),
          pagination: result.pagination,
        }
      }
    }
  }

  private async assertNotBlocked(currentUserId: string, targetUserId: string) {
    if (await this.blocks.existsBetween(currentUserId, [targetUserId])) {
      throw ResourceError.social.userBlocked()
    }
  }
}
