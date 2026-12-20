import { type z } from 'zod'
import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.prisma'
import { type WithViewerState } from '../report-viewer-state.repository'
import type { MobilePcReportSchema } from '../../shared/pc-reports.schemas'
import type { Prisma } from '@orm/client'

const HARDWARE_SELECT = { id: true, modelName: true, brand: { select: { name: true } } } as const

export const MOBILE_PC_REPORT_SELECT = {
  id: true,
  gameId: true,
  authorId: true,
  cpuId: true,
  gpuId: true,
  emulatorId: true,
  os: true,
  osVersion: true,
  memorySize: true,
  notes: true,
  createdAt: true,
  upvoteCount: true,
  downvoteCount: true,
  voteCount: true,
  game: {
    select: { id: true, title: true, imageUrl: true, system: { select: { id: true, name: true } } },
  },
  cpu: { select: HARDWARE_SELECT },
  gpu: { select: HARDWARE_SELECT },
  emulator: { select: { id: true, name: true, logo: true } },
  performance: { select: { id: true, label: true, rank: true } },
  author: { select: USER_PUBLIC_IDENTITY_SELECT },
  _count: { select: { comments: { where: { deletedAt: null } } } },
} satisfies Prisma.PcListingSelect

export type MobilePcReportRecord = Prisma.PcListingGetPayload<{
  select: typeof MOBILE_PC_REPORT_SELECT
}>

export function mapMobilePcReport(
  record: WithViewerState<MobilePcReportRecord>,
  bannedAuthorIds: ReadonlySet<string>,
): z.output<typeof MobilePcReportSchema> {
  return {
    id: record.id,
    gameId: record.gameId,
    cpuId: record.cpuId,
    gpuId: record.gpuId,
    emulatorId: record.emulatorId,
    os: record.os,
    osVersion: record.osVersion,
    memorySize: record.memorySize,
    notes: record.notes,
    createdAt: record.createdAt,
    upVotes: record.upvoteCount,
    downVotes: record.downvoteCount,
    totalVotes: record.voteCount,
    commentCount: record._count.comments,
    game: record.game,
    cpu: record.cpu,
    gpu: record.gpu,
    emulator: record.emulator,
    performance: record.performance,
    author: record.author && { ...record.author, isBanned: bannedAuthorIds.has(record.author.id) },
    userVote: record.userVote,
    isVerifiedDeveloper: record.isVerifiedDeveloper,
  }
}
