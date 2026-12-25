import { publicReportsWhere } from '@/features/reports/server/report-visibility.policy'
import { adultGamesWhere } from '@/server/policies/game-visibility.policy'
import { ApprovalStatus, Prisma } from '@orm/client'

const SEO_GAME_SELECT = {
  title: true,
  imageUrl: true,
  boxartUrl: true,
  bannerUrl: true,
  isErotic: true,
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
  performance: { select: { label: true, rank: true, description: true } },
  author: { select: { name: true } },
} as const

export const SEO_HANDHELD_REPORT_SELECT = {
  ...SEO_REPORT_SELECT,
  deviceId: true,
  device: { select: { modelName: true, brand: { select: { name: true } } } },
} satisfies Prisma.ListingSelect

export const SEO_PC_REPORT_SELECT = {
  ...SEO_REPORT_SELECT,
  cpuId: true,
  gpuId: true,
  cpu: { select: { modelName: true } },
  gpu: { select: { modelName: true, brand: { select: { name: true } } } },
} satisfies Prisma.PcListingSelect

export const SEO_USER_SELECT = {
  id: true,
  name: true,
  profileImage: true,
} satisfies Prisma.UserSelect

export const SEO_EMULATOR_SELECT = {
  id: true,
  name: true,
  logo: true,
  description: true,
  officialUrl: true,
  repositoryUrl: true,
  androidGithubRepoUrl: true,
  systems: {
    select: { id: true, name: true },
    orderBy: [{ games: { _count: Prisma.SortOrder.desc } }, { name: Prisma.SortOrder.asc }],
  },
} satisfies Prisma.EmulatorSelect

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
