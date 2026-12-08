import { type z } from 'zod'
import { calculateWilsonScore } from '@/utils/wilson-score'
import type { GameReportSchema } from '../../shared/game-reports.schemas'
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
