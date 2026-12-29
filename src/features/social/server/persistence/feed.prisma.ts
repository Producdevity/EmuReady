import { type z } from 'zod'
import { type ReportFeedSchema } from '@/features/social/shared/social.schemas'
import { type RoleHolder } from '@/server/auth/actor'
import { NOT_DELETED } from '@/server/persistence/soft-delete.prisma'
import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.prisma'
import { adultGamesWhere, canSeeAdultGames } from '@/server/policies/game-visibility.policy'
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

export function ownHardwareWhere(userId: string) {
  const saved = { userPreferences: { some: { userId } } }
  return { device: { OR: [saved, { soc: saved }] } } satisfies Prisma.ListingWhereInput
}

export const feedKey = { id: true, createdAt: true } satisfies Prisma.ListingSelect
const report = {
  ...feedKey,
  author: { select: USER_PUBLIC_IDENTITY_SELECT },
  game: {
    select: {
      id: true,
      title: true,
      imageUrl: true,
      boxartUrl: true,
      bannerUrl: true,
      system: { select: { id: true, name: true, key: true } },
    },
  },
  emulator: { select: { name: true } },
  performance: { select: { label: true, rank: true, description: true } },
} satisfies Prisma.ListingSelect & Prisma.PcListingSelect

const hardware = { select: { modelName: true, brand: { select: { name: true } } } } as const

export const handheldSelect = {
  ...report,
  device: { select: { ...hardware.select, id: true, socId: true } },
} satisfies Prisma.ListingSelect
export const pcSelect = { ...report, cpu: hardware, gpu: hardware } satisfies Prisma.PcListingSelect
