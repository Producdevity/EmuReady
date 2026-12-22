import { type Prisma } from '@orm/client'

export const DELETION_FIELDS = {
  deletedAt: true,
  deletionReason: true,
  deletionNote: true,
  deletedBy: { select: { id: true, name: true } },
} satisfies Prisma.ListingSelect & Prisma.PcListingSelect

export type DeletionRecord = Prisma.ListingGetPayload<{ select: typeof DELETION_FIELDS }>
