import { type z } from 'zod'
import { type PeoplePageSchema } from '@/features/social/shared/social.schemas'
import { type GetFollowersSchema, type GetFriendRequestsSchema } from '@/schemas/social'
import { type RoleHolder } from '@/server/auth/actor'
import {
  PrismaRepository,
  type PrismaRepositoryClient,
} from '@/server/persistence/prisma.repository'
import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.prisma'
import { UserBlockRepository } from '@/server/repositories/user-block.repository'
import { paginationResult, resolvePagination } from '@/server/utils/pagination'
import { isUserBanned } from '@/server/utils/query-builders'
import { roleIncludesRole } from '@/utils/permission-system'
import { RelationshipStatus, RelationshipType, Role } from '@orm'
import {
  byName,
  type FollowAccess,
  type FollowDirection,
  followerSelect,
  followableWhere,
  followingSelect,
  followWhere,
  friendsWhere,
  newestFirst,
  receivedSelect,
  requestsWhere,
  sentSelect,
  visibleUserWhere,
} from './persistence/connections.prisma'

export class ConnectionsRepository extends PrismaRepository {
  private readonly blocks = new UserBlockRepository(this.prisma)

  constructor(prisma: PrismaRepositoryClient) {
    super(prisma)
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

  countFollows(userId: string, direction: FollowDirection, access: FollowAccess) {
    return this.prisma.userFollow.count({ where: followWhere(userId, direction, access) })
  }

  async follows(
    direction: FollowDirection,
    input: z.output<typeof GetFollowersSchema>,
    access: FollowAccess,
  ) {
    const where = followWhere(input.userId, direction, access, input.search)
    const page = resolvePagination(input)
    const query = { where, orderBy: newestFirst, skip: page.skip, take: page.take }
    const [rows, total] = await Promise.all([
      direction === 'followers'
        ? this.prisma.userFollow.findMany({ ...query, select: followerSelect })
        : this.prisma.userFollow.findMany({ ...query, select: followingSelect }),
      this.prisma.userFollow.count({ where }),
    ])
    const items = rows.map((row) => ('follower' in row ? row.follower : row.following))
    return { items, pagination: paginationResult(total, page) }
  }

  async friends(viewer: RoleHolder, input: z.output<typeof PeoplePageSchema>) {
    const hidden = await this.blocks.hiddenUserIds(viewer.id)
    const where = friendsWhere(viewer.id, visibleUserWhere(viewer, hidden, input.search))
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

  async friendRequests(viewer: RoleHolder, input: z.output<typeof GetFriendRequestsSchema>) {
    const hidden = await this.blocks.hiddenUserIds(viewer.id)
    const where = requestsWhere(viewer.id, input.direction, visibleUserWhere(viewer, hidden))
    const page = resolvePagination(input)
    const query = { where, orderBy: newestFirst, skip: page.skip, take: page.take }
    const [rows, total] = await Promise.all([
      input.direction === 'received'
        ? this.prisma.userRelationship.findMany({ ...query, select: receivedSelect })
        : this.prisma.userRelationship.findMany({ ...query, select: sentSelect }),
      this.prisma.userRelationship.count({ where }),
    ])
    const items = rows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      user: 'sender' in row ? row.sender : row.receiver,
    }))
    return { items, pagination: paginationResult(total, page) }
  }
}
