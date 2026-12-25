import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.prisma'
import { type Prisma } from '@orm'

const BRANDED_HARDWARE_SELECT = {
  id: true,
  modelName: true,
  brand: { select: { id: true, name: true } },
} as const

const BOOKMARKED_REPORT_SELECT = {
  id: true,
  createdAt: true,
  status: true,
  successRate: true,
  upvoteCount: true,
  voteCount: true,
  _count: { select: { comments: { where: { deletedAt: null } } } },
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
  emulator: { select: { id: true, name: true, logo: true } },
  performance: { select: { id: true, label: true, rank: true, description: true } },
} as const

export const HANDHELD_BOOKMARK_SELECT = {
  id: true,
  createdAt: true,
  listing: {
    select: { ...BOOKMARKED_REPORT_SELECT, device: { select: BRANDED_HARDWARE_SELECT } },
  },
} satisfies Prisma.ListingBookmarkSelect

export const PC_BOOKMARK_SELECT = {
  id: true,
  createdAt: true,
  pcListing: {
    select: {
      ...BOOKMARKED_REPORT_SELECT,
      cpu: { select: BRANDED_HARDWARE_SELECT },
      gpu: { select: BRANDED_HARDWARE_SELECT },
    },
  },
} satisfies Prisma.PcListingBookmarkSelect
