import { type z } from 'zod'
import { USER_PUBLIC_IDENTITY_SELECT } from '@/server/persistence/user.selects'
import { type PcListingsRepository } from '@/server/repositories/pc-listings.repository'
import type {
  MobilePcReportDetailSchema,
  MobilePcReportSchema,
} from '../../shared/pc-reports.schemas'
import type { Prisma } from '@orm/client'

const HARDWARE_SELECT = { id: true, modelName: true, brand: { select: { name: true } } } as const

export const MOBILE_PC_REPORT_SELECT = {
  id: true,
  gameId: true,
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
  record: MobilePcReportRecord,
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
    commentCount: record._count.comments,
    game: record.game,
    cpu: record.cpu,
    gpu: record.gpu,
    emulator: record.emulator,
    performance: record.performance,
    author: record.author,
  }
}

export type PcReportDetailRecord = NonNullable<
  Awaited<ReturnType<PcListingsRepository['getByIdWithDetails']>>
>

export function mapMobilePcReportDetail(
  record: PcReportDetailRecord,
): z.output<typeof MobilePcReportDetailSchema> {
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
    status: record.status,
    createdAt: record.createdAt,
    upVotes: record.upVotes,
    downVotes: record.downVotes,
    userVote: record.userVote,
    game: {
      id: record.game.id,
      title: record.game.title,
      imageUrl: record.game.imageUrl,
      system: { id: record.game.system.id, name: record.game.system.name },
    },
    cpu: mapHardware(record.cpu),
    gpu: record.gpu ? mapHardware(record.gpu) : null,
    emulator: { id: record.emulator.id, name: record.emulator.name, logo: record.emulator.logo },
    performance: {
      id: record.performance.id,
      label: record.performance.label,
      rank: record.performance.rank,
    },
    author: record.author
      ? { id: record.author.id, name: record.author.name, profileImage: record.author.profileImage }
      : null,
    customFieldValues: record.customFieldValues.map((field) => ({
      id: field.id,
      value: field.value,
      customFieldDefinition: {
        id: field.customFieldDefinition.id,
        name: field.customFieldDefinition.name,
        label: field.customFieldDefinition.label,
        type: field.customFieldDefinition.type,
        options: field.customFieldDefinition.options,
        rangeUnit: field.customFieldDefinition.rangeUnit,
        displayOrder: field.customFieldDefinition.displayOrder,
      },
    })),
  }
}

function mapHardware(hardware: {
  id: string
  modelName: string
  brand: { name: string }
}): MobilePcReportRecord['cpu'] {
  return { id: hardware.id, modelName: hardware.modelName, brand: { name: hardware.brand.name } }
}

export const PC_REPORT_VOTE_TARGET_SELECT = { authorId: true } satisfies Prisma.PcListingSelect

export const PC_REPORT_COMMENT_VOTE_TARGET_SELECT = {
  id: true,
  userId: true,
  pcListingId: true,
  score: true,
  pcListing: { select: { authorId: true } },
} satisfies Prisma.PcListingCommentSelect

export type PcReportCommentVoteTarget = Prisma.PcListingCommentGetPayload<{
  select: typeof PC_REPORT_COMMENT_VOTE_TARGET_SELECT
}>
