import { type Prisma } from '@orm/client'

const CREATED_REPORT_SELECT = {
  id: true,
  status: true,
  authorId: true,
  gameId: true,
  emulatorId: true,
} as const

export const CREATED_HANDHELD_SELECT = {
  ...CREATED_REPORT_SELECT,
  deviceId: true,
} satisfies Prisma.ListingSelect

export const CREATED_PC_SELECT = {
  ...CREATED_REPORT_SELECT,
  cpuId: true,
  gpuId: true,
} satisfies Prisma.PcListingSelect
