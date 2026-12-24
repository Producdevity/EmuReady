import { type Prisma } from '@orm/client'

const DELETE_TARGET_SELECT = {
  id: true,
  status: true,
  authorId: true,
  gameId: true,
  emulatorId: true,
  deletedAt: true,
  deletionReason: true,
} as const

export const HANDHELD_DELETE_TARGET_SELECT = {
  ...DELETE_TARGET_SELECT,
  deviceId: true,
} satisfies Prisma.ListingSelect

export const PC_DELETE_TARGET_SELECT = {
  ...DELETE_TARGET_SELECT,
  cpuId: true,
  gpuId: true,
} satisfies Prisma.PcListingSelect

export const DELETION_NOTICE_SELECT = {
  authorId: true,
  deletedAt: true,
  deletionReason: true,
} satisfies Prisma.ListingSelect & Prisma.PcListingSelect
