import { type z } from 'zod'
import { type SocialProfileSchema } from '@/features/social/shared/social.schemas'
import { AppError } from '@/lib/errors'
import { type GetFollowersSchema, type GetFriendsSchema } from '@/schemas/social'
import { type RoleHolder } from '@/server/auth/actor'
import { type SocialRepository } from '@/server/repositories/social.repository'
import { visibleList } from '@/server/repositories/types'
import { type ConnectionsRepository } from './connections.repository'
import { type FollowAccess, type FollowDirection } from './persistence/connections.prisma'

type FollowInput = z.output<typeof GetFollowersSchema>
type Relationship = Awaited<ReturnType<SocialRepository['getRelationshipStatus']>>
type Profile = z.output<typeof SocialProfileSchema>

function friendStatus(relationship: Relationship | null): NonNullable<Profile['friendStatus']> {
  if (relationship?.isFriend) return { status: 'friends' }
  const pending = relationship?.pendingRequest
  if (!pending) return { status: 'none' }
  return pending.direction === 'sent'
    ? { status: 'sent' }
    : { status: 'received', requestId: pending.id }
}

export class SocialService {
  constructor(
    private readonly social: SocialRepository,
    private readonly connections: ConnectionsRepository,
    private readonly access: (userId: string, viewer?: RoleHolder) => Promise<FollowAccess>,
  ) {}

  async followCounts(userId: string, viewer?: RoleHolder) {
    return this.connections.followCounts(userId, await this.access(userId, viewer))
  }

  async followers(input: FollowInput, viewer?: RoleHolder) {
    return this.connections.followers(input, await this.access(input.userId, viewer))
  }

  async following(input: FollowInput, viewer?: RoleHolder) {
    return this.connections.following(input, await this.access(input.userId, viewer))
  }

  friendships(viewer: RoleHolder, input: z.output<typeof GetFriendsSchema>) {
    if (input.userId !== viewer.id) return AppError.forbidden('You can only view your own friends')
    return this.connections.friendships(viewer, input)
  }

  async profile(userId: string, viewer?: RoleHolder): Promise<Profile> {
    const access = await this.access(userId, viewer)
    const { followersVisible, followingVisible, allowFollows, allowFriendRequests } = access
    const other = viewer && viewer.id !== userId
    const [counts, isFollowing, relationship, canInteract] = await Promise.all([
      this.connections.followCounts(userId, access),
      other ? this.social.isFollowing(viewer.id, userId) : false,
      other ? this.social.getRelationshipStatus(viewer.id, userId) : null,
      other && (allowFollows || allowFriendRequests)
        ? this.connections.canInteract(viewer, userId)
        : false,
    ])
    const status = friendStatus(relationship)
    return {
      followersVisible,
      followingVisible,
      ...counts,
      isFollowing,
      canFollow: canInteract && allowFollows,
      canSendFriendRequest:
        !!viewer &&
        canInteract &&
        allowFriendRequests &&
        status.status === 'none' &&
        !(await this.connections.hasDeclinedRequest(viewer.id, userId)),
      ...(viewer && { friendStatus: status }),
    }
  }

  async followList(direction: FollowDirection, input: FollowInput, viewer?: RoleHolder) {
    const result = await this[direction](input, viewer)
    if (result.visibility === 'hidden') return result
    const { pagination } = result
    const items = result.items.map((row) => ('follower' in row ? row.follower : row.following))
    if (!viewer || !items.length)
      return visibleList(
        items.map((user) => ({ ...user, isFollowing: false, canFollow: false })),
        pagination,
      )
    const ids = items.map((item) => item.id)
    const [statuses, followable] = await Promise.all([
      this.social.getBulkFollowStatuses(viewer.id, ids),
      this.connections.followableIds(viewer, ids),
    ])
    return visibleList(
      items.map((user) => ({
        ...user,
        isFollowing: statuses[user.id],
        canFollow: followable.has(user.id),
      })),
      pagination,
    )
  }
}
