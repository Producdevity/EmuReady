import { type z } from 'zod'
import { type SocialProfileSchema } from '@/features/social/shared/social.schemas'
import { type GetFollowersSchema } from '@/schemas/social'
import { type RoleHolder } from '@/server/auth/actor'
import { type SocialRepository } from '@/server/repositories/social.repository'
import { hiddenList, visibleList } from '@/server/repositories/types'
import { type ConnectionsRepository } from './connections.repository'
import { type FollowAccess, type FollowDirection } from './persistence/connections.prisma'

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

  async profile(userId: string, viewer?: RoleHolder): Promise<Profile> {
    const access = await this.access(userId, viewer)
    const { followersVisible, followingVisible, allowFollows, allowFriendRequests } = access
    const other = viewer && viewer.id !== userId
    const [followersCount, followingCount, isFollowing, relationship, canInteract] =
      await Promise.all([
        followersVisible ? this.connections.countFollows(userId, 'followers', access) : null,
        followingVisible ? this.connections.countFollows(userId, 'following', access) : null,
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
      followersCount,
      followingCount,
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

  async followList(
    direction: FollowDirection,
    input: z.output<typeof GetFollowersSchema>,
    viewer?: RoleHolder,
  ) {
    const access = await this.access(input.userId, viewer)
    if (!(direction === 'followers' ? access.followersVisible : access.followingVisible))
      return hiddenList()
    const { items, pagination } = await this.connections.follows(direction, input, access)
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
