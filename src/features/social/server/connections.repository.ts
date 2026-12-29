import { type z } from 'zod'
import { type PeoplePageSchema } from '@/features/social/shared/social.schemas'
import { type GetFollowersSchema, type GetFriendRequestsSchema } from '@/schemas/social'
import { type RoleHolder } from '@/server/auth/actor'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import {
  FOLLOWER_SELECT,
  FOLLOWING_SELECT,
  RELATIONSHIP_SELECT,
} from '@/server/persistence/social.prisma'
import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.prisma'
import { hiddenList, visibleList } from '@/server/repositories/types'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { isUserBanned } from '@/server/utils/query-builders'
import { roleIncludesRole } from '@/utils/permission-system'
import { RelationshipStatus, RelationshipType, Role } from '@orm'
import { type Prisma } from '@orm/client'
import {
  byName,
  unblockedUserWhere,
  type FollowAccess,
  type FollowDirection,
  followableWhere,
  followWhere,
  friendshipsWhere,
  friendsWhere,
  newestFirst,
  requestsWhere,
} from './persistence/connections.prisma'

type FollowInput = z.output<typeof GetFollowersSchema>
type Page = z.output<typeof PeoplePageSchema>

export class ConnectionsRepository extends PrismaRepository {
  private readonly blocks = new UserBlockRepository(this.prisma)

  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
  }

  removeFriend(userId: string, friendId: string) {
    return this.prisma.userRelationship.deleteMany({
      where: friendshipsWhere(userId, { id: friendId }),
    })
  }

  async canInteract(viewer: RoleHolder, userId: string) {
    const [banned, blocked] = await Promise.all([
      isUserBanned(this.prisma, viewer.id),
      // A block against staff permits profile reads but still prevents interaction.
      roleIncludesRole(viewer.role, Role.MODERATOR) &&
        this.blocks.existsBetween(viewer.id, [userId]),
    ])
    return !banned && !blocked
  }

  async followableIds(viewer: RoleHolder, userIds: string[]) {
    if (!userIds.length || (await isUserBanned(this.prisma, viewer.id))) return new Set<string>()
    const users = await this.prisma.user.findMany({
      where: followableWhere(viewer.id, userIds),
      select: { id: true },
    })
    return new Set(users.map((user) => user.id))
  }

  async hasDeclinedRequest(senderId: string, receiverId: string) {
    const count = await this.prisma.userRelationship.count({
      where: {
        senderId,
        receiverId,
        type: RelationshipType.FRIEND,
        status: RelationshipStatus.DECLINED,
      },
    })
    return count > 0
  }

  async followCounts(userId: string, access: FollowAccess) {
    const count = (direction: FollowDirection) => {
      const where = followWhere(userId, direction, access)
      return where ? this.prisma.userFollow.count({ where }) : null
    }
    const [followersCount, followingCount] = await Promise.all([
      count('followers'),
      count('following'),
    ])
    return { followersCount, followingCount }
  }

  followers(input: FollowInput, access: FollowAccess) {
    return this.followPage(input, access, 'followers', FOLLOWER_SELECT)
  }

  following(input: FollowInput, access: FollowAccess) {
    return this.followPage(input, access, 'following', FOLLOWING_SELECT)
  }

  private async followPage<T extends Prisma.UserFollowSelect>(
    input: FollowInput,
    access: FollowAccess,
    direction: FollowDirection,
    select: T,
  ) {
    const where = followWhere(input.userId, direction, access, input.search)
    if (!where) return hiddenList()
    const page = resolvePagination(input)
    const [items, total] = await Promise.all([
      this.prisma.userFollow.findMany({
        where,
        orderBy: newestFirst,
        skip: page.skip,
        take: page.take,
        select,
      }),
      this.prisma.userFollow.count({ where }),
    ])
    return visibleList(items, paginationResult(total, page))
  }

  private async unblockedPeer(viewer: RoleHolder, search?: string) {
    return unblockedUserWhere(viewer, await this.blocks.hiddenUserIds(viewer.id), search)
  }

  async friends(viewer: RoleHolder, input: Page) {
    const where = friendsWhere(viewer.id, await this.unblockedPeer(viewer, input.search))
    const page = resolvePagination(input)
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_PUBLIC_IDENTITY_SELECT,
        orderBy: byName,
        skip: page.skip,
        take: page.take,
      }),
      this.prisma.user.count({ where }),
    ])
    return { items, pagination: paginationResult(total, page) }
  }

  async friendships(viewer: RoleHolder, input: Page) {
    const where = friendshipsWhere(viewer.id, await this.unblockedPeer(viewer, input.search))
    return this.relationshipPage(where, input)
  }

  async friendshipRequests(viewer: RoleHolder, input: z.output<typeof GetFriendRequestsSchema>) {
    const where = requestsWhere(viewer.id, input.direction, await this.unblockedPeer(viewer))
    return this.relationshipPage(where, input)
  }

  private async relationshipPage(where: Prisma.UserRelationshipWhereInput, input: Page) {
    const page = resolvePagination(input)
    const [items, total] = await Promise.all([
      this.prisma.userRelationship.findMany({
        where,
        orderBy: newestFirst,
        skip: page.skip,
        take: page.take,
        select: RELATIONSHIP_SELECT,
      }),
      this.prisma.userRelationship.count({ where }),
    ])
    return { items, pagination: paginationResult(total, page) }
  }

  async friendRequests(viewer: RoleHolder, input: z.output<typeof GetFriendRequestsSchema>) {
    const { items, pagination } = await this.friendshipRequests(viewer, input)
    return {
      items: items.map(({ id, createdAt, sender, receiver }) => ({
        id,
        createdAt,
        user: input.direction === 'received' ? sender : receiver,
      })),
      pagination,
    }
  }
}
