import { type z } from 'zod'
import { type ReportFeedSchema } from '@/features/social/shared/social.schemas'
import { type RoleHolder } from '@/server/auth/actor'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { adultGamesWhere, canSeeAdultGames } from '@/server/policies/game-visibility.policy'
import { SocialRepository } from '@/server/repositories/social.repository'
import { ApprovalStatus } from '@orm'
import { type Prisma } from '@orm/client'
import { visibleUserWhere } from './connections.prisma'

export type FeedViewer = RoleHolder & { showNsfw: boolean }
export type FeedInput = z.output<typeof ReportFeedSchema>

export function feedWhere(viewer: FeedViewer, scope: FeedInput['scope'], hidden: string[]) {
  return {
    ...NOT_DELETED,
    status: ApprovalStatus.APPROVED,
    game: { status: ApprovalStatus.APPROVED, ...adultGamesWhere(canSeeAdultGames(viewer)) },
    author: {
      is: {
        ...visibleUserWhere(viewer, hidden),
        NOT: { settings: { showActivityInFeed: false } },
        ...(scope === 'following' && { followers: { some: { followerId: viewer.id } } }),
      },
    },
  } satisfies Prisma.ListingWhereInput & Prisma.PcListingWhereInput
}

export const feedKey = { id: true, createdAt: true } satisfies Prisma.ListingSelect
const preview = {
  game: { select: { id: true, title: true, system: { select: { name: true, key: true } } } },
  performance: { select: { label: true, rank: true } },
} satisfies Prisma.ListingSelect & Prisma.PcListingSelect

export const handheldSelect = {
  ...SocialRepository.includes.listingFeedItem,
  ...preview,
} satisfies Prisma.ListingSelect

export const pcSelect = {
  ...SocialRepository.includes.pcListingFeedItem,
  ...preview,
} satisfies Prisma.PcListingSelect
