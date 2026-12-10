import type { Prisma } from '@orm/client'

const REPORT_EDIT_SELECT = {
  id: true,
  authorId: true,
  status: true,
  processedAt: true,
  gameId: true,
  emulatorId: true,
} satisfies Prisma.ListingSelect & Prisma.PcListingSelect

export const HANDHELD_EDIT_SELECT = {
  ...REPORT_EDIT_SELECT,
  deviceId: true,
} satisfies Prisma.ListingSelect

export const PC_EDIT_SELECT = {
  ...REPORT_EDIT_SELECT,
  cpuId: true,
  gpuId: true,
} satisfies Prisma.PcListingSelect
