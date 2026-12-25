import { ResourceError } from '@/lib/errors'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.prisma'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { excludeUserIds } from '@/server/utils/user-block-filters'
import { roleIncludesRole } from '@/utils/permission-system'
import { TIME_CONSTANTS } from '@/utils/time'
import { ApprovalStatus, Prisma, RelationshipStatus, RelationshipType, Role } from '@orm/client'
import { BaseRepository } from './base.repository'
import { hiddenList, visibleList } from './types'
import type { VisibilityContext, VisibilityGatedList } from './types'

const socialUserSelect = {
  id: true,
  name: true,
  profileImage: true,
  role: true,
  trustScore: true,
} satisfies Prisma.UserSelect

const feedGameSelect = {
  title: true,
  imageUrl: true,
  boxartUrl: true,
  bannerUrl: true,
  system: { select: { id: true, name: true, key: true } },
} satisfies Prisma.GameSelect

const socialIncludes = {
  followerWithUser: {
    id: true,
    createdAt: true,
    follower: { select: socialUserSelect },
  } satisfies Prisma.UserFollowSelect,

  followingWithUser: {
    id: true,
    createdAt: true,
    following: { select: socialUserSelect },
  } satisfies Prisma.UserFollowSelect,

  relationshipWithUsers: {
    id: true,
    createdAt: true,
    sender: { select: socialUserSelect },
    receiver: { select: socialUserSelect },
  } satisfies Prisma.UserRelationshipSelect,

  listingFeedItem: {
    id: true,
    createdAt: true,
    author: { select: USER_PUBLIC_IDENTITY_SELECT },
    game: { select: feedGameSelect },
    device: {
      select: { id: true, modelName: true, socId: true, brand: { select: { name: true } } },
    },
    emulator: { select: { name: true } },
    performance: { select: { label: true, rank: true, description: true } },
  } satisfies Prisma.ListingSelect,

  pcListingFeedItem: {
    id: true,
    createdAt: true,
    author: { select: USER_PUBLIC_IDENTITY_SELECT },
    game: { select: feedGameSelect },
    cpu: { select: { modelName: true, brand: { select: { name: true } } } },
    gpu: { select: { modelName: true, brand: { select: { name: true } } } },
    emulator: { select: { name: true } },
    performance: { select: { label: true, rank: true, description: true } },
  } satisfies Prisma.PcListingSelect,
} as const

type FollowerListItem = Prisma.UserFollowGetPayload<{
  select: (typeof socialIncludes)['followerWithUser']
}>

type FollowingListItem = Prisma.UserFollowGetPayload<{
  select: (typeof socialIncludes)['followingWithUser']
}>

export class SocialRepository extends BaseRepository {
  static readonly selects = {
    user: socialUserSelect,
  } as const

  static readonly includes = socialIncludes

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

  async getFollowers(
    userId: string,
    page: number,
    limit: number,
    ctx?: VisibilityContext,
    search?: string,
  ): Promise<VisibilityGatedList<FollowerListItem>> {
    const hiddenUserIds = await this.hiddenUserIdsFor(ctx)
    if (hiddenUserIds.includes(userId)) throw ResourceError.social.userBlocked()

    const isOwner = ctx?.requestingUserId === userId
    const isMod = roleIncludesRole(ctx?.requestingUserRole, Role.MODERATOR)

    if (!isOwner && !isMod) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { settings: { select: { followersVisible: true } } },
      })
      if (user && !(user.settings?.followersVisible ?? true)) {
        return hiddenList()
      }
    }

    const pagination = resolvePagination({ page, limit })
    const hiddenFilter = excludeUserIds(hiddenUserIds)
    const where: Prisma.UserFollowWhereInput = {
      followingId: userId,
      ...(hiddenFilter ? { followerId: hiddenFilter } : {}),
      ...(search ? { follower: { name: { contains: search, mode: this.mode } } } : {}),
    }

    const [items, total] = await Promise.all([
      this.prisma.userFollow.findMany({
        where,
        select: SocialRepository.includes.followerWithUser,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.userFollow.count({ where }),
    ])

    return visibleList(items, paginationResult(total, pagination))
  }

  async getFollowing(
    userId: string,
    page: number,
    limit: number,
    ctx?: VisibilityContext,
    search?: string,
  ): Promise<VisibilityGatedList<FollowingListItem>> {
    const hiddenUserIds = await this.hiddenUserIdsFor(ctx)
    if (hiddenUserIds.includes(userId)) throw ResourceError.social.userBlocked()

    const isOwner = ctx?.requestingUserId === userId
    const isMod = roleIncludesRole(ctx?.requestingUserRole, Role.MODERATOR)

    if (!isOwner && !isMod) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { settings: { select: { followingVisible: true } } },
      })
      if (user && !(user.settings?.followingVisible ?? true)) {
        return hiddenList()
      }
    }

    const pagination = resolvePagination({ page, limit })
    const hiddenFilter = excludeUserIds(hiddenUserIds)
    const where: Prisma.UserFollowWhereInput = {
      followerId: userId,
      ...(hiddenFilter ? { followingId: hiddenFilter } : {}),
      ...(search ? { following: { name: { contains: search, mode: this.mode } } } : {}),
    }

    const [items, total] = await Promise.all([
      this.prisma.userFollow.findMany({
        where,
        select: SocialRepository.includes.followingWithUser,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.userFollow.count({ where }),
    ])

    return visibleList(items, paginationResult(total, pagination))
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

  async getFollowCounts(userId: string) {
    const [followersCount, followingCount] = await Promise.all([
      this.prisma.userFollow.count({ where: { followingId: userId } }),
      this.prisma.userFollow.count({ where: { followerId: userId } }),
    ])

    return { followersCount, followingCount }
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

  async removeFriend(currentUserId: string, friendId: string) {
    return this.handleDatabaseOperation(
      () =>
        this.prisma.userRelationship.deleteMany({
          where: {
            type: RelationshipType.FRIEND,
            status: RelationshipStatus.ACCEPTED,
            OR: [
              { senderId: currentUserId, receiverId: friendId },
              { senderId: friendId, receiverId: currentUserId },
            ],
          },
        }),
      'UserRelationship',
    )
  }

  async getFriendRequests(
    currentUserId: string,
    direction: 'sent' | 'received',
    page: number,
    limit: number,
  ) {
    const pagination = resolvePagination({ page, limit })

    const where: Prisma.UserRelationshipWhereInput =
      direction === 'received'
        ? {
            receiverId: currentUserId,
            status: RelationshipStatus.PENDING,
            type: RelationshipType.FRIEND,
          }
        : {
            senderId: currentUserId,
            status: RelationshipStatus.PENDING,
            type: RelationshipType.FRIEND,
          }

    const [items, total] = await Promise.all([
      this.prisma.userRelationship.findMany({
        where,
        select: SocialRepository.includes.relationshipWithUsers,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.userRelationship.count({ where }),
    ])

    return { items, pagination: paginationResult(total, pagination) }
  }

  async getFriends(
    userId: string,
    page: number,
    limit: number,
    ctx?: VisibilityContext,
    search?: string,
  ) {
    const hiddenUserIds = await this.hiddenUserIdsFor(ctx)
    if (hiddenUserIds.includes(userId)) throw ResourceError.social.userBlocked()

    const pagination = resolvePagination({ page, limit })

    const searchFilter = search ? { name: { contains: search, mode: this.mode } } : undefined
    const hiddenFilter = excludeUserIds(hiddenUserIds)
    const where: Prisma.UserRelationshipWhereInput = {
      type: RelationshipType.FRIEND,
      status: RelationshipStatus.ACCEPTED,
      OR: [
        {
          senderId: userId,
          ...(hiddenFilter ? { receiverId: hiddenFilter } : {}),
          ...(searchFilter ? { receiver: searchFilter } : {}),
        },
        {
          receiverId: userId,
          ...(hiddenFilter ? { senderId: hiddenFilter } : {}),
          ...(searchFilter ? { sender: searchFilter } : {}),
        },
      ],
    }

    const [items, total] = await Promise.all([
      this.prisma.userRelationship.findMany({
        where,
        select: SocialRepository.includes.relationshipWithUsers,
        orderBy: { createdAt: Prisma.SortOrder.desc },
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.userRelationship.count({ where }),
    ])

    return { items, pagination: paginationResult(total, pagination) }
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

  // `currentUserId` scopes follows; `viewerId` applies blocks and is null on API-key-only requests.
  async getActivityFeed(
    currentUserId: string,
    page: number,
    limit: number,
    options?: {
      scope?: 'following' | 'community'
      type?: 'all' | 'listing' | 'pcListing'
      /** Only Handheld Reports for a device or chip the user saved. */
      isOwnHardware?: boolean
    },
  ) {
    const scope = options?.scope ?? 'following'
    const isOwnHardware = options?.isOwnHardware ?? false
    const type = isOwnHardware ? 'listing' : (options?.type ?? 'all')
    const pagination = resolvePagination({ page, limit })

    let authorFilter: Prisma.ListingWhereInput['authorId'] | undefined
    let pcAuthorFilter: Prisma.PcListingWhereInput['authorId'] | undefined

    if (scope === 'following') {
      const followedUsers = await this.prisma.userFollow.findMany({
        where: { followerId: currentUserId },
        select: { followingId: true },
      })
      const followedIds = followedUsers.map((f) => f.followingId)

      if (followedIds.length === 0) {
        return { items: [], pagination: paginationResult(0, pagination) }
      }

      authorFilter = { in: followedIds }
      pcAuthorFilter = { in: followedIds }
    }

    const hiddenFilter = excludeUserIds(await this.blocks.hiddenUserIds(currentUserId))
    const activityFilter = {
      author: { is: { NOT: { settings: { showActivityInFeed: false } } } },
      ...(hiddenFilter ? { AND: [{ authorId: hiddenFilter }] } : {}),
    }

    const fetchCount = pagination.skip + pagination.take

    const listingWhere: Prisma.ListingWhereInput = {
      ...(authorFilter ? { authorId: authorFilter } : {}),
      status: ApprovalStatus.APPROVED,
      ...NOT_DELETED,
      ...activityFilter,
      ...(isOwnHardware
        ? {
            device: {
              OR: [
                { userPreferences: { some: { userId: currentUserId } } },
                { soc: { userPreferences: { some: { userId: currentUserId } } } },
              ],
            },
          }
        : {}),
    }
    const pcListingWhere = {
      ...(pcAuthorFilter ? { authorId: pcAuthorFilter } : {}),
      status: ApprovalStatus.APPROVED,
      ...NOT_DELETED,
      ...activityFilter,
    }

    const [listings, pcListings, listingCount, pcListingCount] = await Promise.all([
      type === 'pcListing'
        ? Promise.resolve([])
        : this.prisma.listing.findMany({
            where: listingWhere,
            select: SocialRepository.includes.listingFeedItem,
            orderBy: { createdAt: Prisma.SortOrder.desc },
            take: fetchCount,
          }),
      type === 'listing'
        ? Promise.resolve([])
        : this.prisma.pcListing.findMany({
            where: pcListingWhere,
            select: SocialRepository.includes.pcListingFeedItem,
            orderBy: { createdAt: Prisma.SortOrder.desc },
            take: fetchCount,
          }),
      type === 'pcListing'
        ? Promise.resolve(0)
        : this.prisma.listing.count({ where: listingWhere }),
      type === 'listing'
        ? Promise.resolve(0)
        : this.prisma.pcListing.count({ where: pcListingWhere }),
    ])

    type FeedItem =
      | { type: 'listing'; data: (typeof listings)[number] }
      | { type: 'pcListing'; data: (typeof pcListings)[number] }

    const merged: FeedItem[] = [
      ...listings.map((l) => ({ type: 'listing' as const, data: l })),
      ...pcListings.map((l) => ({ type: 'pcListing' as const, data: l })),
    ].sort((a, b) => b.data.createdAt.getTime() - a.data.createdAt.getTime())

    const paged = merged.slice(pagination.skip, fetchCount)
    const total = listingCount + pcListingCount

    return { items: paged, pagination: paginationResult(total, pagination) }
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
            select: SocialRepository.includes.followerWithUser,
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
            select: SocialRepository.includes.followingWithUser,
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
            select: SocialRepository.includes.relationshipWithUsers,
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

  private async hiddenUserIdsFor(ctx?: VisibilityContext): Promise<string[]> {
    return ctx?.requestingUserId ? this.blocks.hiddenUserIds(ctx.requestingUserId) : []
  }
}
