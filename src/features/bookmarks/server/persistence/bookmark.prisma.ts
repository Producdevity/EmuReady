import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.prisma'
import { type Prisma } from '@orm'

export const bookmarkSelects = {
  listingBookmark: {
    id: true,
    createdAt: true,
    listing: {
      select: {
        id: true,
        createdAt: true,
        status: true,
        successRate: true,
        voteCount: true,
        _count: { select: { comments: { where: { deletedAt: null } } } },
        author: { select: USER_PUBLIC_IDENTITY_SELECT },
        game: {
          select: {
            id: true,
            title: true,
            system: { select: { id: true, name: true, key: true } },
          },
        },
        device: {
          select: {
            id: true,
            modelName: true,
            brand: { select: { id: true, name: true } },
          },
        },
        emulator: { select: { id: true, name: true, logo: true } },
        performance: { select: { id: true, label: true, rank: true, description: true } },
      },
    },
  } satisfies Prisma.ListingBookmarkSelect,

  pcListingBookmark: {
    id: true,
    createdAt: true,
    pcListing: {
      select: {
        id: true,
        createdAt: true,
        status: true,
        successRate: true,
        voteCount: true,
        _count: { select: { comments: { where: { deletedAt: null } } } },
        author: { select: USER_PUBLIC_IDENTITY_SELECT },
        game: {
          select: {
            id: true,
            title: true,
            system: { select: { id: true, name: true, key: true } },
          },
        },
        cpu: {
          select: {
            id: true,
            modelName: true,
            brand: { select: { id: true, name: true } },
          },
        },
        gpu: {
          select: {
            id: true,
            modelName: true,
            brand: { select: { id: true, name: true } },
          },
        },
        emulator: { select: { id: true, name: true, logo: true } },
        performance: { select: { id: true, label: true, rank: true, description: true } },
      },
    },
  } satisfies Prisma.PcListingBookmarkSelect,
} as const
