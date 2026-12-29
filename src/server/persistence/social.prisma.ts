import type { Prisma } from '@orm/client'

const member = {
  select: { id: true, name: true, profileImage: true, role: true, trustScore: true },
} satisfies Prisma.UserDefaultArgs

export const FOLLOWER_SELECT = {
  id: true,
  createdAt: true,
  follower: member,
} satisfies Prisma.UserFollowSelect

export const FOLLOWING_SELECT = {
  id: true,
  createdAt: true,
  following: member,
} satisfies Prisma.UserFollowSelect

export const RELATIONSHIP_SELECT = {
  id: true,
  createdAt: true,
  sender: member,
  receiver: member,
} satisfies Prisma.UserRelationshipSelect
