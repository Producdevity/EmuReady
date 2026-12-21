import { publicReportsWhere } from '@/features/reports/server/report-visibility.policy'
import { adultGamesWhere } from '@/server/policies/game-visibility.policy'
import { ApprovalStatus, Prisma } from '@orm/client'

const SEO_GAME_SELECT = { title: true, imageUrl: true, isErotic: true } as const

const BRANDED_HARDWARE_SELECT = {
  modelName: true,
  brand: { select: { name: true } },
} as const

export const SEO_GAME_RECORD_SELECT = {
  id: true,
  ...SEO_GAME_SELECT,
  system: { select: { name: true } },
} satisfies Prisma.GameSelect

const SEO_REPORT_SELECT = {
  id: true,
  gameId: true,
  emulatorId: true,
  notes: true,
  createdAt: true,
  game: { select: SEO_GAME_SELECT },
  emulator: { select: { name: true } },
  performance: { select: { label: true, rank: true } },
  author: { select: { name: true } },
} as const

export const SEO_HANDHELD_REPORT_SELECT = {
  ...SEO_REPORT_SELECT,
  deviceId: true,
  device: { select: BRANDED_HARDWARE_SELECT },
} satisfies Prisma.ListingSelect

export const SEO_PC_REPORT_SELECT = {
  ...SEO_REPORT_SELECT,
  cpuId: true,
  gpuId: true,
  cpu: { select: BRANDED_HARDWARE_SELECT },
  gpu: { select: BRANDED_HARDWARE_SELECT },
} satisfies Prisma.PcListingSelect

export const SEO_USER_SELECT = {
  id: true,
  name: true,
  profileImage: true,
} satisfies Prisma.UserSelect

export const SITEMAP_ENTRY_SELECT = { id: true, createdAt: true } as const

export const SITEMAP_ORDER = [
  { createdAt: Prisma.SortOrder.desc },
  { id: Prisma.SortOrder.desc },
] as const

const NO_ADULT_GAMES = adultGamesWhere(false)

export const SITEMAP_GAMES_WHERE = {
  status: ApprovalStatus.APPROVED,
  ...NO_ADULT_GAMES,
} satisfies Prisma.GameWhereInput

export function sitemapReportsWhere() {
  return { ...publicReportsWhere(), game: NO_ADULT_GAMES }
}
