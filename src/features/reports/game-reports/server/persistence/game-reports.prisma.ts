import { type z } from 'zod'
import { calculateWilsonScore } from '@/utils/wilson-score'
import type { GameReportSchema, PcGameReportSchema } from '../../shared/game-reports.schemas'
import type { Prisma } from '@orm/client'

export const GAME_REPORT_PAGE_SELECT = {
  id: true,
  deviceId: true,
  emulatorId: true,
  notes: true,
  createdAt: true,
  upvoteCount: true,
  downvoteCount: true,
  device: { select: { modelName: true, brand: { select: { name: true } } } },
  emulator: { select: { name: true } },
  performance: { select: { label: true, rank: true } },
} satisfies Prisma.ListingSelect

export type GameReportPageRecord = Prisma.ListingGetPayload<{
  select: typeof GAME_REPORT_PAGE_SELECT
}>

export function mapGameReport(record: GameReportPageRecord): z.output<typeof GameReportSchema> {
  return {
    id: record.id,
    deviceId: record.deviceId,
    emulatorId: record.emulatorId,
    notes: record.notes,
    createdAt: record.createdAt,
    upVotes: record.upvoteCount,
    downVotes: record.downvoteCount,
    successRate: calculateWilsonScore(record.upvoteCount, record.downvoteCount),
    device: record.device,
    emulator: record.emulator,
    performance: record.performance,
  }
}

const HARDWARE_NAME_SELECT = { modelName: true, brand: { select: { name: true } } } as const

export const PC_GAME_REPORT_PAGE_SELECT = {
  id: true,
  cpuId: true,
  gpuId: true,
  emulatorId: true,
  os: true,
  notes: true,
  createdAt: true,
  upvoteCount: true,
  downvoteCount: true,
  cpu: { select: HARDWARE_NAME_SELECT },
  gpu: { select: HARDWARE_NAME_SELECT },
  emulator: { select: { name: true } },
  performance: { select: { label: true, rank: true } },
} satisfies Prisma.PcListingSelect

export type PcGameReportPageRecord = Prisma.PcListingGetPayload<{
  select: typeof PC_GAME_REPORT_PAGE_SELECT
}>

export function mapPcGameReport(
  record: PcGameReportPageRecord,
): z.output<typeof PcGameReportSchema> {
  return {
    id: record.id,
    cpuId: record.cpuId,
    gpuId: record.gpuId,
    emulatorId: record.emulatorId,
    os: record.os,
    notes: record.notes,
    createdAt: record.createdAt,
    upVotes: record.upvoteCount,
    downVotes: record.downvoteCount,
    successRate: calculateWilsonScore(record.upvoteCount, record.downvoteCount),
    cpu: record.cpu,
    gpu: record.gpu,
    emulator: record.emulator,
    performance: record.performance,
  }
}
