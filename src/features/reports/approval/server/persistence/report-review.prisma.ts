import { pcListingAdminInclude } from '@/server/api/utils/pcListingHelpers'
import { type Prisma } from '@orm/client'

export const HANDHELD_PROCESSED_INCLUDE = {
  game: { include: { system: true } },
  device: { include: { brand: true } },
  emulator: true,
  author: { select: { id: true, name: true } },
  performance: true,
  processedByUser: { select: { id: true, name: true } },
} satisfies Prisma.ListingInclude

export const PC_PROCESSED_INCLUDE = pcListingAdminInclude satisfies Prisma.PcListingInclude
