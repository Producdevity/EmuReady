import * as z from 'zod'
import { ReportCursorPageFields } from '@/features/reports/shared/report-cursor.schemas'
import { PcOs } from '@orm'

export const GetGameReportsPageSchema = z.object({
  gameId: z.uuid(),
  ...ReportCursorPageFields,
})

const HardwareNameSchema = z.object({
  modelName: z.string(),
  brand: z.object({ name: z.string() }),
})

const GameReportFields = {
  id: z.uuid(),
  emulatorId: z.uuid(),
  notes: z.string().nullable(),
  createdAt: z.date(),
  upVotes: z.number().int().min(0),
  downVotes: z.number().int().min(0),
  successRate: z.number().min(0).max(1),
  emulator: z.object({ name: z.string() }),
  performance: z.object({ label: z.string(), rank: z.number().int() }),
}

const HandheldGameReportSchema = z.object({
  ...GameReportFields,
  deviceId: z.uuid(),
  device: HardwareNameSchema,
})

const PcGameReportSchema = z.object({
  ...GameReportFields,
  cpuId: z.uuid(),
  gpuId: z.uuid().nullable(),
  os: z.enum(PcOs),
  cpu: HardwareNameSchema,
  gpu: HardwareNameSchema.nullable(),
})

export const GameReportsPageSchema = z.object({
  items: z.array(HandheldGameReportSchema),
  nextCursor: z.string().nullable(),
})

export const PcGameReportsPageSchema = z.object({
  items: z.array(PcGameReportSchema),
  nextCursor: z.string().nullable(),
})
