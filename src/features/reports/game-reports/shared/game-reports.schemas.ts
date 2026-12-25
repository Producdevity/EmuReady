import * as z from 'zod'
import { ReportCursorPageFields } from '@/features/reports/shared/report-cursor.schemas'
import { PcOs } from '@orm'

export const GetGameReportsPageSchema = z.object({
  gameId: z.uuid(),
  ...ReportCursorPageFields,
})

const GameReportSchema = z.object({
  id: z.uuid(),
  deviceId: z.uuid(),
  emulatorId: z.uuid(),
  notes: z.string().nullable(),
  createdAt: z.date(),
  upVotes: z.number().int().min(0),
  downVotes: z.number().int().min(0),
  successRate: z.number().min(0).max(1),
  device: z.object({ modelName: z.string(), brand: z.object({ name: z.string() }) }),
  emulator: z.object({ name: z.string() }),
  performance: z.object({ label: z.string(), rank: z.number().int() }),
})

export const GameReportsPageSchema = z.object({
  items: z.array(GameReportSchema),
  nextCursor: z.string().nullable(),
})

const HardwareNameSchema = z.object({
  modelName: z.string(),
  brand: z.object({ name: z.string() }),
})

const PcGameReportSchema = z.object({
  id: z.uuid(),
  cpuId: z.uuid(),
  gpuId: z.uuid().nullable(),
  emulatorId: z.uuid(),
  os: z.enum(PcOs),
  notes: z.string().nullable(),
  createdAt: z.date(),
  upVotes: z.number().int().min(0),
  downVotes: z.number().int().min(0),
  successRate: z.number().min(0).max(1),
  cpu: HardwareNameSchema,
  gpu: HardwareNameSchema.nullable(),
  emulator: z.object({ name: z.string() }),
  performance: z.object({ label: z.string(), rank: z.number().int() }),
})

export const PcGameReportsPageSchema = z.object({
  items: z.array(PcGameReportSchema),
  nextCursor: z.string().nullable(),
})
