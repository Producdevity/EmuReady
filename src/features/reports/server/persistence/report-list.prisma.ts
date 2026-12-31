import {
  PC_HARDWARE_SELECT,
  REPORT_CUSTOM_FIELD_VALUE_SELECT,
  REPORT_DEVICE_SELECT,
  REPORT_EMULATOR_SELECT,
  REPORT_GAME_SELECT,
  REPORT_PERFORMANCE_SELECT,
} from '@/features/reports/server/persistence/report.prisma'
import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.prisma'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { Prisma } from '@orm/client'

const REPORT_VERIFICATION_SELECT = {
  id: true,
  verifiedAt: true,
  developer: { select: { id: true, name: true } },
} satisfies Prisma.ListingDeveloperVerificationSelect & Prisma.PcListingDeveloperVerificationSelect

const REPORT_SUMMARY_FIELDS = {
  id: true,
  gameId: true,
  emulatorId: true,
  performanceId: true,
  authorId: true,
  status: true,
  createdAt: true,
  upvoteCount: true,
  downvoteCount: true,
  voteCount: true,
  game: { select: REPORT_GAME_SELECT },
  emulator: { select: REPORT_EMULATOR_SELECT },
  performance: { select: REPORT_PERFORMANCE_SELECT },
  author: { select: USER_PUBLIC_IDENTITY_SELECT },
  developerVerifications: {
    select: REPORT_VERIFICATION_SELECT,
    orderBy: { verifiedAt: Prisma.SortOrder.desc },
  },
  _count: { select: { comments: { where: { deletedAt: null } } } },
} as const

const FEATURED_REPORT_FIELDS = {
  id: true,
  createdAt: true,
  successRate: true,
  upvoteCount: true,
  voteCount: true,
  game: REPORT_SUMMARY_FIELDS.game,
  emulator: REPORT_SUMMARY_FIELDS.emulator,
  performance: REPORT_SUMMARY_FIELDS.performance,
  author: { select: { id: true, name: true } },
  _count: REPORT_SUMMARY_FIELDS._count,
} satisfies Prisma.ListingSelect & Prisma.PcListingSelect

export const FEATURED_HANDHELD_SELECT = {
  ...FEATURED_REPORT_FIELDS,
  device: { select: REPORT_DEVICE_SELECT },
} satisfies Prisma.ListingSelect

export const FEATURED_PC_SELECT = {
  ...FEATURED_REPORT_FIELDS,
  cpu: { select: PC_HARDWARE_SELECT },
  gpu: { select: PC_HARDWARE_SELECT },
} satisfies Prisma.PcListingSelect

export const HANDHELD_REPORT_SUMMARY_SELECT = {
  ...REPORT_SUMMARY_FIELDS,
  deviceId: true,
  device: { select: REPORT_DEVICE_SELECT },
} satisfies Prisma.ListingSelect

export const HANDHELD_REPORT_WITH_NOTES_SELECT = {
  ...HANDHELD_REPORT_SUMMARY_SELECT,
  notes: true,
} satisfies Prisma.ListingSelect

export const PC_REPORT_SUMMARY_SELECT = {
  ...REPORT_SUMMARY_FIELDS,
  cpuId: true,
  gpuId: true,
  memorySize: true,
  os: true,
  osVersion: true,
  cpu: { select: PC_HARDWARE_SELECT },
  gpu: { select: PC_HARDWARE_SELECT },
} satisfies Prisma.PcListingSelect

export const PC_REPORT_WITH_NOTES_SELECT = {
  ...PC_REPORT_SUMMARY_SELECT,
  notes: true,
} satisfies Prisma.PcListingSelect

const REPORT_CARD_FIELDS = {
  id: true,
  emulatorId: true,
  notes: true,
  createdAt: true,
  upvoteCount: true,
  downvoteCount: true,
  emulator: { select: { name: true } },
  performance: { select: { label: true, rank: true } },
} as const

const HARDWARE_NAME_SELECT = { modelName: true, brand: { select: { name: true } } } as const

export const HANDHELD_REPORT_CARD_SELECT = {
  ...REPORT_CARD_FIELDS,
  deviceId: true,
  device: { select: HARDWARE_NAME_SELECT },
} satisfies Prisma.ListingSelect

export const PC_REPORT_CARD_SELECT = {
  ...REPORT_CARD_FIELDS,
  cpuId: true,
  gpuId: true,
  os: true,
  cpu: { select: HARDWARE_NAME_SELECT },
  gpu: { select: HARDWARE_NAME_SELECT },
} satisfies Prisma.PcListingSelect

const REPORT_DETAIL_FIELDS = {
  notes: true,
  customFieldValues: { select: REPORT_CUSTOM_FIELD_VALUE_SELECT },
} as const

export const HANDHELD_REPORT_DETAIL_SELECT = {
  ...HANDHELD_REPORT_SUMMARY_SELECT,
  ...REPORT_DETAIL_FIELDS,
} satisfies Prisma.ListingSelect

export const PC_REPORT_DETAIL_SELECT = {
  ...PC_REPORT_SUMMARY_SELECT,
  ...REPORT_DETAIL_FIELDS,
} satisfies Prisma.PcListingSelect

interface VoteColumns {
  upvoteCount: number
  downvoteCount: number
  voteCount: number
}

interface PublicAuthor {
  id: string
  name: string | null
  profileImage: string | null
}

interface ViewerState {
  userVote: boolean | null
  isVerifiedDeveloper: boolean
}

/** `bannedAuthorIds` is empty for viewers who may not see bans. */
export function toReportView<Report extends VoteColumns & { author: PublicAuthor | null }>(
  report: Report & ViewerState,
  bannedAuthorIds: ReadonlySet<string>,
) {
  const { upvoteCount, downvoteCount, voteCount, author, ...rest } = report
  return {
    ...rest,
    author: author && { ...author, isBanned: bannedAuthorIds.has(author.id) },
    upVotes: upvoteCount,
    downVotes: downvoteCount,
    totalVotes: voteCount,
    successRate: calculateWilsonScore(upvoteCount, downvoteCount),
  }
}
