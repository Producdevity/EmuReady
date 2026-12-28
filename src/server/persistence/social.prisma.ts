import type { Prisma } from '@orm/client'

const socialUserSelect = {
  id: true,
  name: true,
  profileImage: true,
  role: true,
  trustScore: true,
} satisfies Prisma.UserSelect

export const socialIncludes = {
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
}
