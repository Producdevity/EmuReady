import { type RoleHolder } from '@/server/auth/actor'
import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.prisma'
import { buildShadowBanFilter, escapeLikePattern } from '@/server/utils/query-builders'
import { excludeUserIds } from '@/server/utils/user-block-filters'
import { roleIncludesRole } from '@/utils/permission-system'
import { RelationshipStatus, RelationshipType, Role } from '@orm'
import { Prisma } from '@orm/client'

export type FollowDirection = 'followers' | 'following'
export type FollowAccess = {
  viewer?: RoleHolder
  hiddenUserIds: string[]
  bypass: boolean
  followersVisible: boolean
  followingVisible: boolean
  allowFollows: boolean
  allowFriendRequests: boolean
}

export const newestFirst = [{ createdAt: Prisma.SortOrder.desc }, { id: Prisma.SortOrder.desc }]
export const byName = [{ name: Prisma.SortOrder.asc }, { id: Prisma.SortOrder.asc }]

const identity = { select: USER_PUBLIC_IDENTITY_SELECT }
export const followerSelect = { follower: identity } satisfies Prisma.UserFollowSelect
export const followingSelect = { following: identity } satisfies Prisma.UserFollowSelect
const request = { id: true, createdAt: true } satisfies Prisma.UserRelationshipSelect
export const receivedSelect = {
  ...request,
  sender: identity,
} satisfies Prisma.UserRelationshipSelect
export const sentSelect = { ...request, receiver: identity } satisfies Prisma.UserRelationshipSelect

export function visibleUserWhere(
  viewer: RoleHolder | undefined,
  hiddenUserIds: string[],
  search?: string,
  reciprocal?: 'followersVisible' | 'followingVisible',
): Prisma.UserWhereInput {
  const hidden = excludeUserIds(hiddenUserIds)
  const where: Prisma.UserWhereInput = {
    ...buildShadowBanFilter(viewer?.role, viewer?.id),
    ...(hidden && { id: hidden }),
    ...(search && {
      name: { contains: escapeLikePattern(search), mode: Prisma.QueryMode.insensitive },
    }),
  }
  if (!roleIncludesRole(viewer?.role, Role.MODERATOR)) {
    const settings: Prisma.UserSettingsWhereInput[] = [{ profilePublic: false }]
    if (reciprocal) settings.push({ [reciprocal]: false })
    const visible = { NOT: { settings: { OR: settings } } }
    where.AND = viewer ? { OR: [{ id: viewer.id }, visible] } : visible
  }
  return where
}

export function followWhere(
  userId: string,
  direction: FollowDirection,
  access: FollowAccess,
  search?: string,
): Prisma.UserFollowWhereInput {
  const { viewer, hiddenUserIds, bypass } = access
  const reciprocal = direction === 'followers' ? 'followingVisible' : 'followersVisible'
  const peer = visibleUserWhere(viewer, hiddenUserIds, search, bypass ? undefined : reciprocal)
  return direction === 'followers'
    ? { followingId: userId, follower: peer }
    : { followerId: userId, following: peer }
}

export function followableWhere(viewerId: string, userIds: string[]): Prisma.UserWhereInput {
  return {
    id: { in: userIds, not: viewerId },
    NOT: { settings: { allowFollows: false } },
    blocksCreated: { none: { blockedId: viewerId } },
    blocksReceived: { none: { blockerId: viewerId } },
  }
}

export function friendsWhere(userId: string, peer: Prisma.UserWhereInput): Prisma.UserWhereInput {
  const accepted = { type: RelationshipType.FRIEND, status: RelationshipStatus.ACCEPTED }
  return {
    AND: [
      peer,
      {
        OR: [
          { sentRelationships: { some: { ...accepted, receiverId: userId } } },
          { receivedRelationships: { some: { ...accepted, senderId: userId } } },
        ],
      },
    ],
  }
}

export function requestsWhere(
  userId: string,
  direction: 'sent' | 'received',
  peer: Prisma.UserWhereInput,
): Prisma.UserRelationshipWhereInput {
  return {
    type: RelationshipType.FRIEND,
    status: RelationshipStatus.PENDING,
    ...(direction === 'received'
      ? { receiverId: userId, sender: peer }
      : { senderId: userId, receiver: peer }),
  }
}
