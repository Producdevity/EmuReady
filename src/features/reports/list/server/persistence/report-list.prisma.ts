import {
  PC_HARDWARE_SELECT,
  REPORT_CUSTOM_FIELD_VALUE_SELECT,
  REPORT_DEVICE_SELECT,
  REPORT_EMULATOR_SELECT,
  REPORT_GAME_SELECT,
  REPORT_PERFORMANCE_SELECT,
} from '@/server/persistence/report.selects'
import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.selects'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { type Prisma } from '@orm/client'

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
    orderBy: { verifiedAt: 'desc' },
  },
  _count: { select: { votes: true, comments: { where: { deletedAt: null } } } },
} as const

export const HANDHELD_REPORT_SUMMARY_SELECT = {
  ...REPORT_SUMMARY_FIELDS,
  deviceId: true,
  device: { select: REPORT_DEVICE_SELECT },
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

const REPORT_DETAIL_FIELDS = {
  notes: true,
  customFieldValues: { select: REPORT_CUSTOM_FIELD_VALUE_SELECT },
} as const

export const PC_REPORT_VERIFICATIONS_SELECT = {
  authorId: true,
  developerVerifications: { select: REPORT_VERIFICATION_SELECT, orderBy: { verifiedAt: 'desc' } },
} satisfies Prisma.PcListingSelect

export const HANDHELD_REPORT_DETAIL_SELECT = {
  ...HANDHELD_REPORT_SUMMARY_SELECT,
  ...REPORT_DETAIL_FIELDS,
} satisfies Prisma.ListingSelect

export const PC_REPORT_DETAIL_SELECT = {
  ...PC_REPORT_SUMMARY_SELECT,
  ...REPORT_DETAIL_FIELDS,
} satisfies Prisma.PcListingSelect

export type HandheldReportSummaryRecord = Prisma.ListingGetPayload<{
  select: typeof HANDHELD_REPORT_SUMMARY_SELECT
}>
export type PcReportSummaryRecord = Prisma.PcListingGetPayload<{
  select: typeof PC_REPORT_SUMMARY_SELECT
}>
export type HandheldReportDetailRecord = Prisma.ListingGetPayload<{
  select: typeof HANDHELD_REPORT_DETAIL_SELECT
}>
export type PcReportDetailRecord = Prisma.PcListingGetPayload<{
  select: typeof PC_REPORT_DETAIL_SELECT
}>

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

export interface ActiveUserBan {
  id: string
  reason: string
  bannedAt: Date
  expiresAt: Date | null
}

/**
 * Replaces the materialized vote columns with the public vote fields and adds what the viewer
 * sees. `authorBans` is only passed for moderators.
 */
export function toReportView<Report extends VoteColumns & { author: PublicAuthor | null }>(
  report: Report & ViewerState,
  authorBans?: ReadonlyMap<string, ActiveUserBan[]>,
) {
  const { upvoteCount, downvoteCount, voteCount, author, ...rest } = report
  return {
    ...rest,
    author:
      author && authorBans ? { ...author, userBans: authorBans.get(author.id) ?? [] } : author,
    upVotes: upvoteCount,
    downVotes: downvoteCount,
    totalVotes: voteCount,
    successRate: calculateWilsonScore(upvoteCount, downvoteCount),
  }
}
